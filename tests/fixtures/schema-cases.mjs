// Small schemas with data that breaks one rule each. schema-python.py and schema-ajv.mjs record what two other validators say.
const v='https://json-schema.org/draft/2020-12/schema',s=x=>({$schema:v,...x});
export const broken={
 required:[s({required:['email']}),{name:'Ada'}],
 type:[s({properties:{age:{type:'integer'}}}),{age:'42'}],
 extra:[s({properties:{name:{}},additionalProperties:false}),{nmae:'Ada'}],
 enum:[s({properties:{status:{enum:['open','paid']}}}),{status:'Paid'}],
 format:[s({properties:{at:{format:'date-time'}}}),{at:'2026-01-02T09:30:00'}],
 pattern:[s({properties:{zip:{pattern:'^[0-9]{5}$'}}}),{zip:'1067'}],
 minimum:[s({properties:{qty:{minimum:1}}}),{qty:0}],
 anyOf:[s({properties:{id:{anyOf:[{type:'string',minLength:3},{type:'integer',minimum:100}]}}}),{id:7}],
 oneOf:[s({properties:{n:{oneOf:[{type:'integer'},{type:'number'}]}}}),{n:5}],
 unevaluated:[s({allOf:[{properties:{a:{}}}],unevaluatedProperties:false}),{a:1,b:2}],
 minItems:[s({properties:{tags:{minItems:1}}}),{tags:[]}],
 unique:[s({properties:{tags:{uniqueItems:true}}}),{tags:['a','b','a']}],
 dependent:[s({dependentRequired:{card:['cvc']}}),{card:'4'}],
 const:[s({properties:{version:{const:2}}}),{version:1}],
 not:[s({properties:{name:{not:{const:'root'}}}}),{name:'root'}],
 contains:[s({properties:{roles:{contains:{const:'admin'}}}}),{roles:['user']}],
 names:[s({propertyNames:{pattern:'^[a-z]+$'}}),{Name:1}]
};
// Two programs that share no code with this tool must agree on each pair: [schema, data, fits].
export const verdicts=[
 [s({allOf:[{properties:{a:{}},additionalProperties:false},{properties:{b:{}}}]}),{a:1,b:2},false],
 [s({allOf:[{properties:{a:{}}},{properties:{b:{}}}],unevaluatedProperties:false}),{a:1,b:2},true],
 [s({type:'integer'}),1.0,true],[s({type:'integer'}),1.5,false],[s({const:1}),true,false],[s({maxLength:2}),'😀😀',true],
 [s({$ref:'#/$defs/a~1b',$defs:{'a/b':{type:'string'}}}),1,false],[s({$ref:'#x',$defs:{q:{$anchor:'x',type:'string'}}}),'a',true],
 [s({$ref:'#/$defs/n',$defs:{n:{required:['v'],properties:{next:{$ref:'#/$defs/n'}}}}}),{v:1,next:{v:2,next:{}}},false],
 [s({$ref:'item',$defs:{i:{$id:'item',type:'array'}}}),{},false],
 [s({prefixItems:[{type:'string'}],items:false}),['a',1],false],[s({contains:{const:1},minContains:0}),[],true],
 [s({if:{properties:{k:{const:'a'}},required:['k']},then:{required:['x']},else:{required:['y']}}),{k:'a',y:1},false],
 [s({$dynamicAnchor:'n',required:['v'],properties:{c:{$dynamicRef:'#n'}}}),{v:1,c:{}},false],
 [s({patternProperties:{'^x-':true},additionalProperties:false}),{'x-a':1,y:1},false],[s({minLength:3}),5,true],
 [{$schema:'http://json-schema.org/draft-07/schema#',$ref:'#/definitions/a',minLength:5,definitions:{a:{type:'string'}}},'ab',true],
 [{$schema:'http://json-schema.org/draft-07/schema#',items:[{type:'string'}],additionalItems:false},['a',1],false],
 [{$schema:'http://json-schema.org/draft-07/schema#',dependentRequired:{a:['b']}},{a:1},true],
 [{$schema:'http://json-schema.org/draft-07/schema#',dependencies:{a:['b']}},{a:1},false],
 [s({properties:{__proto__x:{type:'string'}}}),{__proto__x:1},false]
];
