// How programs that still follow YAML 1.1 read an unquoted word. The rules are those of PyYAML's resolver;
// tests/fixtures/yaml-pyyaml.py records its real answers.
const bool=/^(?:yes|no|true|false|on|off)$|^(?:Yes|No|True|False|On|Off)$|^(?:YES|NO|TRUE|FALSE|ON|OFF)$/;
const int=/^[-+]?(?:0b[01_]+|0x[0-9a-fA-F_]+|0[0-7_]+|0|[1-9][0-9_]*)$/;
const clock=/^[-+]?[1-9][0-9_]*(?::[0-5]?[0-9])+$/;
const float=/^(?:[-+]?[0-9][0-9_]*\.[0-9_]*(?:[eE][-+][0-9]+)?|\.[0-9][0-9_]*(?:[eE][-+][0-9]+)?|[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*|[-+]?\.(?:inf|Inf|INF)|\.(?:nan|NaN|NAN))$/;
const date=/^\d{4}-\d\d-\d\d$|^\d{4}-\d\d?-\d\d?(?:[Tt]|[ \t]+)\d\d?:\d\d:\d\d(?:\.\d*)?(?:[ \t]*(?:Z|[-+]\d\d?(?::\d\d)?))?$/;

// A number written in groups of sixty: 12:30 is 12 x 60 + 30.
const sixty=text=>{const negative=text[0]==='-';const total=text.replace(/^[-+]/,'').split(':').reduce((sum,part)=>sum*60n+BigInt(part),0n);return negative?-total:total};
function whole(text){
 const negative=text[0]==='-',digits=text.replace(/^[-+]/,'').replaceAll('_','');
 const value=BigInt(/^0[bx]/.test(digits)?digits:digits.length>1&&digits[0]==='0'?'0o'+digits.slice(1):digits);
 return negative?-value:value;
}
// Returns {type, value}: value is text that can be compared and shown.
export function read11(text){
 if(text===''||/^(?:~|null|Null|NULL)$/.test(text))return {type:'null',value:'null'};
 if(bool.test(text))return {type:'bool',value:String(/^(?:yes|true|on)$/i.test(text))};
 // A few forms match but hold no digits, such as 0x_; they are text for our purpose.
 try{if(clock.test(text))return {type:'int',value:String(sixty(text.replaceAll('_','')))};if(int.test(text))return {type:'int',value:String(whole(text))}}catch{return {type:'str',value:text}}
 if(float.test(text)){if(text.includes(':'))return {type:'float',value:'a number in groups of sixty'};const n=text.toLowerCase().replaceAll('_','');return {type:'float',value:n.endsWith('.nan')?'NaN':n.endsWith('.inf')?(n[0]==='-'?'-Infinity':'Infinity'):String(Number(n))}}
 if(date.test(text))return {type:'date',value:text};
 return {type:'str',value:text};
}
