# Records what Python's jsonschema says: node -e "import('./tests/fixtures/schema-cases.mjs').then(c=>console.log(JSON.stringify(c)))" | python3 tests/fixtures/schema-python.py > tests/fixtures/schema-python.json
import json, sys, importlib.metadata
from jsonschema import Draft202012Validator
from jsonschema.validators import validator_for
cases = json.load(sys.stdin)
def messages(schema, data):
    cls = validator_for(schema)
    cls.check_schema(schema)
    return [e.message for e in cls(schema, format_checker=cls.FORMAT_CHECKER).iter_errors(data)]
json.dump({
    "program": "jsonschema " + importlib.metadata.version("jsonschema"),
    "messages": {name: messages(*pair) for name, pair in cases["broken"].items()},
    "verdicts": [not messages(s, d) for s, d, _ in cases["verdicts"]],
}, sys.stdout, indent=1, ensure_ascii=False)
print()
