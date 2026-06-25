#!/bin/bash
# 板块数据预加载 + Vite 启动
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

fetch_sector() {
  local code="$1" name="$2"
  local data=$(curl -s --max-time 5 \
    -H "Referer: https://quote.eastmoney.com/" \
    -H "User-Agent: Mozilla/5.0" \
    "https://push2.eastmoney.com/api/qt/stock/get?secid=90.${code}&fields=f43,f57,f58,f62,f169,f170")
  if [ -n "$data" ]; then
    echo "$data" | python3 -c "
import json,sys
d=json.load(sys.stdin)
if d.get('data'):
    dd=d['data']
    print(json.dumps({'code':'$code','name':'$name','price':dd.get('f43',''),'flow':dd.get('f169',0),'pct':dd.get('f170',0)},ensure_ascii=False))
" 2>/dev/null
  fi
}

echo '[' > "$SCRIPT_DIR/public/sectors.json"
first=true
while IFS='|' read -r code name; do
  result=$(fetch_sector "$code" "$name")
  if [ -n "$result" ]; then
    [ "$first" = false ] && echo ',' >> "$SCRIPT_DIR/public/sectors.json"
    printf '%s' "$result" >> "$SCRIPT_DIR/public/sectors.json"
    first=false
  fi
  sleep 0.3
done << 'EOF'
BK0482|半导体
BK0484|芯片
BK0525|人工智能
BK0493|新能源车
BK0465|医疗器械
BK0476|化学制药
BK0511|军工
BK0451|证券
BK0478|有色金属
BK0480|航天航空
EOF
echo ']' >> "$SCRIPT_DIR/public/sectors.json"

echo "Sector data loaded: $(wc -c < "$SCRIPT_DIR/public/sectors.json") bytes"
exec npx vite --port 8000 --host 0.0.0.0
