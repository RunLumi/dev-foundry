// A small order with the mistakes that people make most often.
export const exampleSchema=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "required": ["id", "customer", "items"],
  "properties": {
    "id": { "type": "integer" },
    "customer": {
      "type": "object",
      "required": ["email"],
      "properties": {
        "email": { "type": "string", "format": "email" }
      }
    },
    "ordered": { "type": "string", "format": "date-time" },
    "status": { "enum": ["open", "paid", "shipped"] },
    "items": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "required": ["sku", "quantity"],
        "properties": {
          "sku": { "type": "string" },
          "quantity": { "type": "integer", "minimum": 1 }
        },
        "additionalProperties": false
      }
    }
  }
}`;
export const exampleData=`{
  "id": "1042",
  "customer": { "mail": "ada@example.com" },
  "ordered": "2026-01-02T09:30:00",
  "status": "Paid",
  "items": [
    { "sku": "TEA-12", "quantity": 2 },
    { "sku": "CUP-3", "quantity": 0, "gift": true }
  ]
}`;
