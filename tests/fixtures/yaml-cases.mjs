// Files that the recorded readers and the checker must judge alike. Record again with:
//   node tests/fixtures/yaml-cases.mjs | tee >(python3 tests/fixtures/yaml-pyyaml.py) | ruby tests/fixtures/yaml-psych.rb
export const broken={
 secondColon:'title: Error: disk full\n',
 entryBelowValue:'server: web\n  port: 80\n',
 tab:'server:\n\tport: 80\n',
 missingSpace:'name: web\nport:80\n',
 openQuote:'name: "web\nport: 80\n',
 openBracket:'ports: [80, 443\nname: web\n',
 apostrophe:"text: 'don't'\n",
 star:'files: *.js\n',
 at:'user: @ada\n',
 percent:'share: %d\n',
 windowsPath:'path: "C:\\data"\n',
 listUnderKeys:'name: web\n- 80\n',
 shallowKey:'server:\n    port: 80\n  name: web\n',
 dashIndent:'ports:\n  - 80\n - 443\n',
 template:'image: {{ .Values.image }}\n',
 missingComma:'size: {w: 1 h: 2}\n'
};
export const good={
 nested:'a:\n  - b: 1\n    c: [x, {y: z}]\n  -\n    - 1\n    - - 2\n',
 listAtKeyLevel:'ports:\n- 80\n- 443\n',
 quotes:'a: \'it\'\'s\'\nb: "tab\\tend \\u00e9"\nc: "two\n  lines"\n',
 folded:'a: >\n  one\n  two\n\n  three\nb: >-\n  x\nc: |+\n  keep\n\nd: |2\n    deep\n',
 merge:'base: &base {image: a, ports: [1]}\nweb:\n  <<: *base\n  image: b\n',
 mergeList:'x: &x {a: 1}\ny: &y {a: 2, c: 3}\nz:\n  <<: [*x, *y]\n  c: 9\n',
 numbers:'- 12\n- -3\n- 1.5\n- 0x1F\n- 0\n- -0.25\n- 6.02e+23\n',
 empty:'a:\nb: ~\nc: ""\nd: {}\ne: []\n',
 comments:'# head\na: 1 # tail\nb: "#x" #y\nc: d#e\n',
 urls:'a: http://example.com:80/x?y=1\nb: 10:aa\nc: a:b\n',
 longKey:'? a\n: 1\n"b c": 2\n',
 documentEnd:'---\na: 1\n...\n',
 unicode:'städte: [Köln, 東京, 😀]\n'
};
export const words=['yes','on','No','ON','off','y','n','true','TRUE','null','~','12:30','1:30:00','08:15','0755','0o17','089','007','1_000','0b101','0x1F','1.10','1e3','1.5e3','1.5e+3','+5','-7','.5','5.','.inf','-.INF','.nan','2026-01-02','2026-01-02 10:00:00','3.10','1.2.3','_1','0_','12e03','192.168.1.1','1,000','NO','Norway'];
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],'file:').href)console.log(JSON.stringify({broken,good,words}));
