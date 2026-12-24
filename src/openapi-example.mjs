// The example that fills the comparison page. Fictional API.
export const exampleBefore = `openapi: 3.0.3
info:
  title: Orders API
  version: 1.0.0
paths:
  /orders:
    get:
      parameters:
        - name: status
          in: query
          schema:
            type: string
            enum: [open, paid, shipped]
      responses:
        "200":
          description: Orders
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: "#/components/schemas/Order"
    post:
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [item]
              properties:
                item:
                  type: string
                currency:
                  type: string
      responses:
        "201":
          description: Created
  /orders/{id}:
    delete:
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
      responses:
        "204":
          description: Deleted
components:
  schemas:
    Order:
      type: object
      required: [id, total]
      properties:
        id:
          type: string
        total:
          type: integer
`;
const change = (text, from, to) => {
  if (text.split(from).length !== 2) throw Error('Example text must occur once: ' + from);
  return text.replace(from, () => to);
};
const removed = exampleBefore.slice(exampleBefore.indexOf('  /orders/{id}:'), exampleBefore.indexOf('components:'));
export const exampleAfter = [
  ['version: 1.0.0', 'version: 2.0.0'],
  ['enum: [open, paid, shipped]\n', 'enum: [open, paid]\n        - name: limit\n          in: query\n          schema:\n            type: integer\n'],
  ['required: [item]', 'required: [item, currency]'],
  [removed, ''],
  ['total:\n          type: integer\n', 'total:\n          type: string\n        trackingUrl:\n          type: string\n'],
].reduce((text, [from, to]) => change(text, from, to), exampleBefore);
