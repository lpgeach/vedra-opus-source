# Git Workflow Skill

## Overview
This skill covers Git version control best practices and workflows.

## Git Setup
```bash
# Configure Git
git config --global user.name "Your Name"
git config --global user.email "your.email@example.com"

# Initialize repository
git init

# Add remote
git remote add origin https://github.com/username/repo.git
```

## Branching Strategy

### Git Flow
- `main` - Production code
- `develop` - Development integration
- `feature/*` - New features
- `release/*` - Release preparation
- `hotfix/*` - Production fixes

### GitHub Flow
- `main` - Production code
- `feature/*` - New features (short-lived branches)

## Commit Convention

### Conventional Commits
```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

### Types
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes
- `refactor`: Code refactoring
- `test`: Adding tests
- `chore`: Maintenance tasks

## Common Commands

### Basic Workflow
```bash
# Create feature branch
git checkout -b feature/new-feature

# Stage changes
git add .

# Commit changes
git commit -m "feat: add new feature"

# Push to remote
git push origin feature/new-feature

# Create pull request
# (via GitHub/GitLab interface)
```

### Useful Commands
```bash
# View status
git status

# View history
git log --oneline --graph

# Stash changes
git stash
git stash pop

# Reset changes
git reset --soft HEAD~1  # Undo last commit, keep changes
git reset --hard HEAD~1  # Undo last commit, discard changes
```

## Best Practices
1. **Commit Often**: Small, focused commits
2. **Write Good Commit Messages**: Follow conventional commits
3. **Use Branches**: Keep main branch clean
4. **Review Code**: Use pull requests
5. **Test Before Merge**: Ensure CI passes
6. **Keep History Clean**: Squash meaningless commits

## Git Hooks
```bash
# Pre-commit hook
#!/bin/sh
npm run lint
npm test

# Commit message hook
#!/bin/sh
npx commitlint --edit $1
```

## Tools
- **GitHub/GitLab**: Remote repositories
- **VS Code Git**: Built-in Git integration
- **GitKraken**: GUI client
- **Husky**: Git hooks
- **Commitlint**: Commit message validation
- **Standard Version**: Automated versioning