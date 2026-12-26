const fs = require("fs");
const books = JSON.parse(fs.readFileSync("web/data/catalog.json", "utf8"));
const q = (value) => "'" + String(value).replace(/'/g, "''") + "'";
const inserts = books.map((book) => {
  const year = book.year == null ? "null" : Number(book.year);
  return `insert into public.books (id, gutenberg_id, title, author, category, year) values (${q(book.id)}, ${Number(book.gutenbergId)}, ${q(book.title)}, ${q(book.author)}, ${q(book.category)}, ${year}) on conflict (id) do nothing;`;
}).join("\n");
const sql = `-- Local catalog seed. Safe to re-run.\n${inserts}\n\nupdate public.profiles as p\nset role = 'admin'\nfrom auth.users as u\nwhere p.id = u.id and lower(u.email) = 'admin@quadralib.local';\n`;
fs.writeFileSync("supabase/dev-seed.sql", sql);
console.log(`Wrote ${books.length} books`);
