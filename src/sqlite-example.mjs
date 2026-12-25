// A small invented shop, so the viewer can be tried without a file.
export const exampleSql=`
CREATE TABLE customers(id INTEGER PRIMARY KEY,name TEXT NOT NULL,country TEXT,joined TEXT);
INSERT INTO customers VALUES(1,'Ada Lind','Sweden','2026-01-14'),(2,'Bruno Reyes','Mexico','2026-02-02'),(3,'Chi Tran','Vietnam','2026-02-20'),(4,'Dana Weiss','Germany',NULL),(5,'Emeka Obi','Nigeria','2026-04-09');
CREATE TABLE products(id INTEGER PRIMARY KEY,name TEXT NOT NULL UNIQUE,price REAL NOT NULL,icon BLOB);
INSERT INTO products VALUES(1,'Notebook',4.5,x'89504e470d0a1a0a0000000d49484452000000200000002002030000000e1492670000000c504c5445ffffff019edd0062a4ffffff3eac5e250000001e4944415478da6360c003b4a68686868690cef8ffffff60504c0203270000f3b73bcffdeabbb40000000049454e44ae426082'),(2,'Pencil',0.8,NULL),(3,'Desk lamp',32.0,NULL);
CREATE TABLE orders(id INTEGER PRIMARY KEY,customer_id INTEGER NOT NULL REFERENCES customers(id),product_id INTEGER NOT NULL REFERENCES products(id),quantity INTEGER NOT NULL DEFAULT 1,ordered TEXT NOT NULL);
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<240)
INSERT INTO orders SELECT i,1+(i*7)%5,1+(i*5)%3,1+(i*11)%6,date('2026-03-01','+'||i||' days') FROM n;
CREATE INDEX orders_customer ON orders(customer_id);
CREATE VIEW sales_by_country AS SELECT c.country,sum(o.quantity) AS items,round(sum(o.quantity*p.price),2) AS total FROM orders o JOIN customers c ON c.id=o.customer_id JOIN products p ON p.id=o.product_id GROUP BY c.country ORDER BY total DESC;
`;
