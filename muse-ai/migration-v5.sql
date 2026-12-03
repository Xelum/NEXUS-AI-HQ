CREATE TABLE IF NOT EXISTS publication_chunks (
 project_id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('interior','cover')),
 part INTEGER NOT NULL CHECK(part >= 0),
 data TEXT NOT NULL,
 PRIMARY KEY(project_id,kind,part),
 FOREIGN KEY(project_id) REFERENCES projects(id)
);