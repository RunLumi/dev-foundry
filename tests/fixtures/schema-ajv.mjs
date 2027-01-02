// Records what Ajv says. Ajv is not a dependency of this project: AJV_FROM=/a/project/with/ajv/package.json node tests/fixtures/schema-ajv.mjs > tests/fixtures/schema-ajv.json
import {createRequire} from 'node:module';
import {broken,verdicts} from './schema-cases.mjs';
const load=createRequire(process.env.AJV_FROM),formats=load('ajv-formats').default;
const make=schema=>{const ajv=new (load(schema.$schema.includes('2020-12')?'ajv/dist/2020':'ajv').default)({allErrors:true,strict:false});formats(ajv);return ajv.compile(schema)};
const messages=(schema,data)=>{const check=make(schema);check(data);return (check.errors??[]).map(e=>e.message)};
console.log(JSON.stringify({program:'ajv '+load('ajv/package.json').version,messages:Object.fromEntries(Object.entries(broken).map(([name,pair])=>[name,messages(...pair)])),verdicts:verdicts.map(([s,d])=>!messages(s,d).length)},null,1));
