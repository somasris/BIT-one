# BITone Development Guidelines

These mandatory project-wide rules apply to the entire **BITone** project without exception.

---

## A. Git Commit Policy

Every individual logical change must be followed by a separate Git commit.

### Workflow

1. Implement one logical change.
2. Run relevant tests and checks.
3. Inspect the changed files.
4. Stage only the intended files.
5. Create a Conventional Commit.
6. Verify the commit and working tree.

### Conventional Commit Formats

Use standard Conventional Commit prefixes:

- `feat(scope): description`
- `fix(scope): description`
- `test(scope): description`
- `docs(scope): description`
- `chore(scope): description`
- `refactor(scope): description`

### Commit Hygiene Rules

- Never combine unrelated logical changes into one commit.
- Avoid blind `git add .`. Always inspect `git status` and stage specific files.
- Never commit secrets, credentials, environment files, or generated sensitive data.

---

## B. Module Completion Documentation

Every completed module must have a report under:

`docs/modules/<module-name>/MODULE_COMPLETION_REPORT.md`

Each report must contain the following sections:

1. Module objectives
2. Implemented functionality
3. Web implementation
4. Mobile implementation
5. Backend changes
6. Database changes
7. API changes
8. Tests executed and results
9. Security and permission verification
10. Issues fixed
11. Known limitations
12. Relevant commit hashes
13. Final verification status

> **Completion Gate:** A module must not be marked **COMPLETE** until its implementation, integration, testing, documentation, and commits have been verified.

---

## C. Development Workflow

- Develop web and mobile together, module by module.
- Plan the next module before implementing it.
- Do not silently change approved requirements.
- Document important architecture decisions.
- Test every logical change.
- Perform module-level verification before declaring completion.
- Maintain documentation as the project evolves.
