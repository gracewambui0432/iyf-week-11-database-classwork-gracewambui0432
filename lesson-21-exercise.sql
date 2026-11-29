-- ============================================
-- LESSON 21 — CLASSWORK EXERCISE (SQL half) · Task 21.5
-- Completed by Grace
-- ============================================

DROP TABLE IF EXISTS posts;
DROP TABLE IF EXISTS users;

-- PART 1 — Create table and insert rows

-- TODO 1.1
CREATE TABLE posts (
  id INTEGER PRIMARY KEY,
  author TEXT NOT NULL,
  title TEXT NOT NULL,
  likes INTEGER DEFAULT 0
);

-- TODO 1.2 - one author has two posts
INSERT INTO posts (author, title, likes) VALUES
  ('maisori', 'Hello SQL', 3),
  ('maisori', 'Second Post', 10),
  ('grace', 'My Community Hub', 5);

-- TODO 1.3
SELECT * FROM posts;

-- PART 2 — Try to break it

-- TODO 2.1 - DO NOT RUN, it fails on purpose:
-- INSERT INTO posts (author, likes) VALUES ('mallory', 5);
-- Your answer — what error did you get?
-- ERROR: NOT NULL constraint failed: posts.title

-- TODO 2.2
INSERT INTO posts (author, title) VALUES ('grace', 'No Likes Given');
SELECT * FROM posts;
-- Answer: likes = 0
-- Decided by: likes INTEGER DEFAULT 0 in CREATE TABLE

-- TODO 2.3
-- Which of the two stops them? The database NOT NULL constraint stops them.
-- Which of the two is CommunityHub relying on? Mongoose validation in Node.
-- Mongoose only works if you go through Node. NOT NULL works for EVERYONE.

-- PART 3 — Query it

-- TODO 3.1 - most-liked first
SELECT * FROM posts ORDER BY likes DESC;

-- TODO 3.2 - only one author
SELECT * FROM posts WHERE author = 'maisori';

-- TODO 3.3 - count per author
SELECT author, COUNT(*) AS post_count FROM posts GROUP BY author;

-- PART 4 — Second table and JOIN

-- TODO 4.1
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL
);

INSERT INTO users (username, email) VALUES
  ('maisori', 'maisori@example.com'),
  ('grace', 'grace@example.com');

-- TODO 4.2
ALTER TABLE posts ADD COLUMN user_id INTEGER REFERENCES users(id);
UPDATE posts SET user_id = 1 WHERE author = 'maisori';
UPDATE posts SET user_id = 2 WHERE author = 'grace';

-- TODO 4.3 - JOIN
SELECT posts.title, users.email
FROM posts
JOIN users ON posts.user_id = users.id;

-- PART 5 — ORM question

-- TODO 5.1 - FOUR jobs of ORM/ODM:
-- 1. Validation
-- 2. Defaults
-- 3. Type-casting / Structure
-- 4. Query building / Protection against SQL injection

-- TODO 5.2 is in README.md