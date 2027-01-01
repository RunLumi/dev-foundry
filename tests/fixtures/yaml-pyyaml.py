# Records what PyYAML, which shares no code with src/, says about the files of yaml-cases.mjs.
import datetime, json, os, sys, yaml
cases = json.load(sys.stdin)
def value(v):
    if isinstance(v, (datetime.date, datetime.datetime)): return ['date', str(v)]
    return [{'NoneType': 'null'}.get(type(v).__name__, type(v).__name__), json.dumps(v) if not isinstance(v, str) else v]
def read(text):
    try: return {'ok': True, 'json': json.dumps(yaml.safe_load(text), ensure_ascii=False)}
    except yaml.MarkedYAMLError as e: return {'ok': False, 'message': e.problem, 'line': e.problem_mark.line + 1}
    except Exception as e: return {'ok': False, 'message': str(e)}
out = {'tool': 'PyYAML ' + yaml.__version__, 'answers': {k: read(t) for group in ('broken', 'good') for k, t in cases[group].items()},
       'words': {w: value(yaml.safe_load('- ' + w)[0]) for w in cases['words']}}
with open(os.path.join(os.path.dirname(__file__), 'yaml-pyyaml.json'), 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, indent=1); f.write('\n')
