## Task 21.5 - When would I choose SQL over NoSQL?

I would choose SQL when data must never be bad, even if someone bypasses the app.
In this exercise, NOT NULL in SQLite blocked a post with no title, while the raw
MongoDB store accepted it. For linked data like users and posts, that
database-level guarantee and JOINs matter more than MongoDB's flexibility.
