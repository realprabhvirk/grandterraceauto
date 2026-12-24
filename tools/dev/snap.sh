#!/bin/bash
# Freeze a copy of the game for a test run, so work can go on while it is tested: bash tools/dev/snap.sh <folder>
# Then serve it: ./dev.cmd npx vite --config "<folder>/vite.snap.mjs"   (port 5190)
set -e
D="$1"; mkdir -p "$D"
for d in src public/assets public/loading public/phone public/voices scripts tools/blender tools/voices docs; do mkdir -p "$D/$d"; robocopy "$(cygpath -w "$PWD/$d")" "$(cygpath -w "$D/$d")" //MIR //NFL //NDL //NJH //NJS //NP //XD __pycache__ > /dev/null || [ $? -lt 8 ]; done
[ -d "$D/public/music" ] || cp -r public/. "$D/public/"
cp index.html package.json vite.config.js dev.cmd "$D/"; [ -f public/favicon.svg ] && cp public/favicon.svg "$D/public/"
cat > "$D/vite.snap.mjs" <<EOT
export default { root: '$D', cacheDir: '$D/.vite-snap', server: { host: '127.0.0.1', port: 5190, strictPort: true, hmr: false, watch: null, fs: { strict: false } }, build: { target: 'esnext' } };
EOT
[ -e "$D/node_modules" ] || cmd //c mklink //J "$(cygpath -w "$D/node_modules")" "$(cygpath -w "$PWD/node_modules")" > /dev/null
[ -e "$D/.tools" ] || cmd //c mklink //J "$(cygpath -w "$D/.tools")" "$(cygpath -w "$PWD/.tools")" > /dev/null
echo "frozen $(date +%H:%M:%S)"
# The dev server lists public/ once when it starts: restart it whenever a new asset file has appeared.
