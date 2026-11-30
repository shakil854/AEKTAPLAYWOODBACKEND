# Project Rules — AEKTA PLAYWOOD BACKEND

These rules are mandatory for every task in this repository.

## 1. Database & Schema Safety (Zero Data Loss)
- **Database**: Use **MySQL** with **Sequelize** (`mysql2` + `sequelize`).
- **Sync Policy**: Always use `sequelize.sync({ alter: true })` when syncing models.
- **Strictly Forbidden**: NEVER use `sequelize.sync({ force: true })`, `DROP TABLE`, `TRUNCATE`, or any destructive migration/query that could wipe or lose live production data.
- Any schema change must preserve existing rows and data in the live database.

## 2. Git Safety
- **Strictly Forbidden**: NEVER run `git push` (or push to any remote branch/repository).
- Local commits or status/diff checks are allowed only when requested, but pushing to remote is never permitted.

