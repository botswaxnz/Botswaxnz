#!/usr/bin/env python3
"""Detect the Android project type inside the uploaded ZIP for build-apk.yml.

Modes:
  detect  find the project kind and root: flutter, gradle, react-native, capacitor, cordova
  plan    after the project is prepared: pick the app module, JDK and Gradle version

Results go to $GITHUB_OUTPUT. Failures print ::error:: so the bot can show the reason.
"""
import json
import os
import re
import sys

ROOT = os.path.join(os.environ.get('RUNNER_TEMP', '/tmp'), 'android-project')
WANT_MODULE = (os.environ.get('WANT_MODULE') or '').strip().strip(':').replace('/', ':')
SKIP_DIRS = {'.git', '.gradle', 'build', '.dart_tool', 'node_modules', '.idea', '__MACOSX', 'Pods', 'ios', '.pub-cache'}
PRIORITY = {'flutter': 0, 'capacitor': 1, 'react-native': 2, 'cordova': 3, 'gradle': 4}
APP_PLUGIN = re.compile(r'com\.android\.application|android\.application|android-application|androidApplication')

# Minimum Gradle version per Android Gradle Plugin version (highest first).
AGP_GRADLE = [
    ((9, 0), '9.1.0'), ((8, 11), '8.13'), ((8, 9), '8.11.1'), ((8, 8), '8.10.2'), ((8, 7), '8.9'),
    ((8, 5), '8.7'), ((8, 4), '8.6'), ((8, 3), '8.4'), ((8, 2), '8.2'), ((8, 0), '8.0'),
    ((7, 4), '7.5'), ((7, 3), '7.4'), ((7, 2), '7.3.3'), ((7, 1), '7.2'), ((7, 0), '7.0.2'),
    ((4, 2), '6.7.1'), ((4, 1), '6.5'), ((4, 0), '6.1.1'),
    ((3, 5), '5.6.4'), ((3, 3), '4.10.1'), ((3, 0), '4.1'),
]


def fail(message):
    print(f'::error::{message}')
    sys.exit(1)


def emit(**values):
    lines = [f'{key}={value}' for key, value in values.items()]
    for line in lines:
        print(line)
    path = os.environ.get('GITHUB_OUTPUT')
    if path:
        with open(path, 'a', encoding='utf-8') as handle:
            handle.write('\n'.join(lines) + '\n')


def summary(text):
    path = os.environ.get('GITHUB_STEP_SUMMARY')
    if path:
        with open(path, 'a', encoding='utf-8') as handle:
            handle.write(text + '\n')


def read(path):
    try:
        with open(path, encoding='utf-8', errors='ignore') as handle:
            return handle.read()
    except OSError:
        return ''


def first_file(directory, names):
    for name in names:
        path = os.path.join(directory, name)
        if os.path.isfile(path):
            return path
    return None


def gradle_file(directory):
    return first_file(directory, ['build.gradle', 'build.gradle.kts'])


def settings_file(directory):
    return first_file(directory, ['settings.gradle', 'settings.gradle.kts'])


def vtuple(text):
    nums = [int(n) for n in re.findall(r'\d+', text)[:3]]
    return tuple(nums + [0] * (3 - len(nums)))


def subdirs(directory):
    try:
        names = sorted(os.listdir(directory))
    except OSError:
        return []
    return [n for n in names if os.path.isdir(os.path.join(directory, n)) and n not in SKIP_DIRS and not n.startswith('.')]


def is_app_module(directory):
    path = gradle_file(directory)
    if not path:
        return False
    text = '\n'.join(line for line in read(path).splitlines() if 'apply false' not in line)
    return bool(APP_PLUGIN.search(text))


def app_modules(gradle_root):
    """Application modules in Gradle notation ('app', 'mobile:app'); '' means the root itself."""
    found = []
    for a in subdirs(gradle_root):
        path_a = os.path.join(gradle_root, a)
        if is_app_module(path_a):
            found.append(a)
        for b in subdirs(path_a):
            if is_app_module(os.path.join(path_a, b)):
                found.append(f'{a}:{b}')
    if not found and is_app_module(gradle_root):
        found.append('')
    found.sort(key=lambda m: (m != 'app', m.count(':'), m))
    return found


def walk(root, max_depth=7):
    for current, dirs, files in os.walk(root):
        depth = current[len(root):].count(os.sep)
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        if depth >= max_depth:
            dirs[:] = []
        yield depth, current, files


def package_json(directory):
    try:
        return json.loads(read(os.path.join(directory, 'package.json')) or '{}')
    except ValueError:
        return {}


def dependencies(pkg):
    merged = {}
    for key in ('dependencies', 'devDependencies'):
        merged.update(pkg.get(key) or {})
    return merged


def classify(directory, files):
    if 'pubspec.yaml' in files and re.search(r'sdk:\s*flutter', read(os.path.join(directory, 'pubspec.yaml'))):
        return 'flutter'
    if 'package.json' in files:
        deps = dependencies(package_json(directory))
        if '@capacitor/core' in deps or first_file(directory, ['capacitor.config.ts', 'capacitor.config.json', 'capacitor.config.js']):
            return 'capacitor'
        if 'react-native' in deps or 'expo' in deps:
            return 'react-native'
    if 'config.xml' in files and '<widget' in read(os.path.join(directory, 'config.xml')):
        return 'cordova'
    if any(f in files for f in ('settings.gradle', 'settings.gradle.kts', 'build.gradle', 'build.gradle.kts')) and app_modules(directory):
        return 'gradle'
    return None


def node_version(root):
    nvmrc = read(os.path.join(root, '.nvmrc')).strip().lstrip('v')
    match = re.match(r'(\d+)', nvmrc) if nvmrc else None
    if not match:
        engines = (package_json(root).get('engines') or {}).get('node', '')
        match = re.search(r'(\d+)', str(engines))
    major = int(match.group(1)) if match else 20
    return str(min(max(major, 18), 22))


def package_manager(root):
    declared = str(package_json(root).get('packageManager', '')).split('@')[0]
    if declared in ('yarn', 'pnpm', 'npm'):
        return declared
    if os.path.isfile(os.path.join(root, 'yarn.lock')):
        return 'yarn'
    if os.path.isfile(os.path.join(root, 'pnpm-lock.yaml')):
        return 'pnpm'
    return 'npm'


def flutter_version(root):
    """Pinned Flutter version (FVM or pubspec), or one that matches an old Dart constraint, or '' for latest stable."""
    for rel in ('.fvmrc', os.path.join('.fvm', 'fvm_config.json')):
        try:
            data = json.loads(read(os.path.join(root, rel)) or '{}')
        except ValueError:
            data = {}
        value = str(data.get('flutter') or data.get('flutterSdkVersion') or '')
        match = re.match(r'\d+\.\d+\.\d+', value)
        if match:
            return match.group(0)
    pubspec = read(os.path.join(root, 'pubspec.yaml'))
    env = re.search(r'^environment:\s*\n((?:[ \t]+.*\n?)+)', pubspec, re.M)
    block = env.group(1) if env else ''
    exact = re.search(r'^\s+flutter:\s*["\']?(\d+\.\d+\.\d+)["\']?\s*$', block, re.M)
    if exact:
        return exact.group(1)
    sdk = re.search(r'^\s+sdk:\s*["\']?([^"\'\n#]+)', block, re.M)
    if sdk:
        constraint = sdk.group(1)
        lower = re.search(r'>=\s*(\d+)\.(\d+)', constraint)
        upper = re.search(r'<\s*(\d+)\.(\d+)', constraint)
        caret = re.search(r'\^\s*(\d+)\.(\d+)', constraint)
        low = (int(lower.group(1)), int(lower.group(2))) if lower else ((int(caret.group(1)), int(caret.group(2))) if caret else None)
        high = (int(upper.group(1)), int(upper.group(2))) if upper else ((int(caret.group(1)) + 1, 0) if caret else None)
        if high and high <= (3, 0):  # Dart 2 only project
            return '2.10.5' if low and low < (2, 12) else '3.7.12'
    return ''


def find_agp(blob):
    patterns = [
        r'com\.android\.tools\.build:gradle:(\d+)\.(\d+)',
        r'^\s*(?:agp|androidGradlePlugin|android-gradle-plugin|androidGradle)\s*=\s*"(\d+)\.(\d+)',
        r'com\.android\.(?:application|library)["\']\)?\s*version\s*\(?["\'](\d+)\.(\d+)',
    ]
    for pattern in patterns:
        match = re.search(pattern, blob, re.M | re.I)
        if match:
            return int(match.group(1)), int(match.group(2))
    return None


def min_gradle(agp):
    if not agp:
        return None
    for key, version in AGP_GRADLE:
        if agp >= key:
            return version
    return None


def detect():
    if not os.path.isdir(ROOT):
        fail('ZIP tidak berhasil diekstrak.')
    candidates = []
    for depth, current, files in walk(ROOT):
        kind = classify(current, files)
        if kind:
            candidates.append((depth, PRIORITY[kind], current, kind))
    if not candidates:
        fail('Project Android tidak ditemukan. ZIP harus berisi salah satu: Flutter (pubspec.yaml), Android native (settings.gradle + module app), React Native/Expo, Capacitor/Ionic, atau Cordova (config.xml).')
    _, _, root, kind = sorted(candidates)[0]

    if kind in ('flutter', 'capacitor', 'react-native'):
        gradle_root = os.path.join(root, 'android')
    elif kind == 'cordova':
        gradle_root = os.path.join(root, 'platforms', 'android')
    else:
        gradle_root = root

    print(f'Project type: {kind}; root: {os.path.relpath(root, ROOT)}')
    emit(
        kind=kind,
        root=root,
        gradle_root=gradle_root,
        node=node_version(root),
        pm=package_manager(root),
        flutter_version=flutter_version(root) if kind == 'flutter' else '',
    )


def repair_wrapper(properties_path, needed):
    contents = read(properties_path)
    current = re.search(r'gradle-([\d.]+)(?:-rc-\d+)?-(?:all|bin)\.zip', contents)
    if current and vtuple(current.group(1)) >= vtuple(needed):
        return
    contents = re.sub(r'^distributionUrl=.*$', '', contents, flags=re.M)
    contents = re.sub(r'^distributionSha256Sum=.*\n?', '', contents, flags=re.M)
    contents = re.sub(r'\n{3,}', '\n\n', contents).rstrip()
    contents += f'\ndistributionUrl=https\\://services.gradle.org/distributions/gradle-{needed}-bin.zip\n'
    with open(properties_path, 'w', encoding='utf-8') as handle:
        handle.write(contents)
    print(f'Gradle wrapper dinaikkan ke {needed}')


def plan():
    kind = os.environ['KIND']
    gradle_root = os.environ['GRADLE_ROOT']
    if not os.path.isdir(gradle_root):
        fail(f'Folder Android tidak ditemukan ({os.path.relpath(gradle_root, ROOT)}). Project belum bisa dibuat otomatis.')
    modules = app_modules(gradle_root)
    if not modules:
        fail('Tidak ada module aplikasi Android (com.android.application). Mungkin ini library, hanya module aplikasi yang bisa dijadikan APK.')

    module = ''
    if kind in ('gradle', 'react-native', 'capacitor'):
        if WANT_MODULE and WANT_MODULE in modules:
            module = WANT_MODULE
        elif WANT_MODULE and WANT_MODULE != 'app':
            names = ', '.join(m or '(root)' for m in modules)
            fail(f'Module "{WANT_MODULE}" tidak ditemukan. Module aplikasi yang ada: {names}')
        else:
            module = modules[0]

    texts = []
    for name in sorted(os.listdir(gradle_root)):
        if name.endswith(('.gradle', '.kts', '.properties')):
            texts.append(read(os.path.join(gradle_root, name)))
    texts.append(read(os.path.join(gradle_root, 'gradle', 'libs.versions.toml')))
    props_path = os.path.join(gradle_root, 'gradle', 'wrapper', 'gradle-wrapper.properties')
    props = read(props_path)
    texts.append(props)
    for m in modules:
        module_dir = os.path.join(gradle_root, m.replace(':', os.sep))
        try:
            for name in sorted(os.listdir(module_dir)):
                if name.endswith(('.gradle', '.kts')):
                    texts.append(read(os.path.join(module_dir, name)))
        except OSError:
            pass
    blob = '\n'.join(texts)

    agp = find_agp(blob)
    wrapper_match = re.search(r'gradle-([\d.]+)(?:-rc-\d+)?-(?:all|bin)\.zip', props)
    wrapper_version = vtuple(wrapper_match.group(1)) if wrapper_match else None

    jdk = 17
    if re.search(r'VERSION_21\b|JavaLanguageVersion\.of\(\s*21\s*\)|jvmTarget\s*=\s*["\']21["\']|jvmToolchain\(\s*21\s*\)', blob):
        jdk = 21
    elif agp and agp[0] <= 3:
        jdk = 8
    elif agp and agp[0] < 7:
        jdk = 11
    elif not agp and wrapper_version and wrapper_version < (7, 3, 0):
        jdk = 11 if wrapper_version >= (5, 0, 0) else 8

    needed = min_gradle(agp)
    if jdk >= 21 and (needed is None or vtuple(needed) < (8, 5, 0)):
        needed = '8.5'

    has_wrapper = (
        os.path.isfile(os.path.join(gradle_root, 'gradlew'))
        and os.path.isfile(os.path.join(gradle_root, 'gradle', 'wrapper', 'gradle-wrapper.jar'))
        and os.path.isfile(props_path)
    )
    gradle_version = ''
    if has_wrapper:
        if needed:
            repair_wrapper(props_path, needed)
    else:
        gradle_version = needed or '8.9'

    agp_text = f'{agp[0]}.{agp[1]}' if agp else 'tidak terbaca'
    summary(
        '### Hasil deteksi\n'
        f'- Tipe project: `{kind}`\n'
        f'- Module: `{module or "-"}`\n'
        f'- JDK: `{jdk}`\n'
        f'- AGP: `{agp_text}`\n'
        f'- Gradle: `{"wrapper project" if has_wrapper else gradle_version}`'
    )
    emit(module=module, jdk=jdk, has_wrapper='true' if has_wrapper else 'false', gradle_version=gradle_version)


if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'detect'
    if mode == 'detect':
        detect()
    elif mode == 'plan':
        plan()
    else:
        fail(f'Mode tidak dikenal: {mode}')
