import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const run = (...args) => execFileSync(process.execPath, ['node_modules/@capacitor/cli/bin/capacitor', ...args], {stdio:'inherit'});
if (!existsSync('android')) run('add','android');
run('sync','android');
const path = 'android/app/src/main/AndroidManifest.xml';
const xml = readFileSync(path, 'utf8').replace('android:allowBackup="true"', 'android:allowBackup="false"');
if (!xml.includes('android:allowBackup="false"')) throw Error('请检查 AndroidManifest.xml 的 allowBackup 配置');
writeFileSync(path,xml);
