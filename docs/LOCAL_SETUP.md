# FamilyConnect - Local Development Setup Guide

This guide explains how to prepare your development environment, install dependencies, run FamilyConnect locally, execute tests, and build the application.

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Prerequisites](#2-prerequisites)
3. [Clone the Repository](#3-clone-the-repository)
4. [Install Dependencies](#4-install-dependencies)
5. [Run FamilyConnect Locally](#5-run-familyconnect-locally)
6. [Run Unit Tests](#6-run-unit-tests)
7. [Run End-to-End Tests](#7-run-end-to-end-tests)
8. [Check Code Formatting](#8-check-code-formatting)
9. [Build the Application](#9-build-the-application)
10. [Complete Local Verification](#10-complete-local-verification)
11. [Troubleshooting](#11-troubleshooting)
12. [Git Development Workflow](#12-git-development-workflow)

---

## 1. Project Overview

FamilyConnect is a family management application designed to help families organize and manage their family information.

The application is being developed using the following technology stack:

| Technology       | Purpose                                                       |
| ---------------- | ------------------------------------------------------------- |
| Angular          | Frontend application framework                                |
| Angular Material | UI components and design system                               |
| TypeScript       | Application programming language                              |
| Supabase         | Planned backend, database, authentication, and cloud services |
| Jest             | Unit testing                                                  |
| Cypress          | End-to-end testing                                            |
| Gherkin          | Behavior-driven test scenarios                                |
| Prettier         | Code formatting                                               |
| GitHub Actions   | Continuous integration                                        |

### Current Development Status

The project is currently in Phase 1, focused on establishing the development foundation.

The following capabilities are already configured:

- Angular application structure
- Angular Material
- Unit testing with Jest
- End-to-end testing with Cypress and Gherkin
- Code formatting with Prettier
- Automated CI workflow with separate jobs for code quality, unit tests, production build, and E2E tests

The Supabase client library and initial Supabase service are configured. Authentication, database operations, and application features will be implemented in later development phases.

## 2. Prerequisites

Before setting up FamilyConnect, install the following tools.

### Operating System

FamilyConnect development can be performed on:

- Windows 10 or later
- macOS
- Linux

The commands in this guide use PowerShell syntax for Windows. Developers using macOS or Linux can adapt the commands to their terminal.

### Git

Git is required to clone the repository and manage source code.

Download: https://git-scm.com/downloads

Verify the installation:

```powershell
git --version
```

### Node.js and npm

Node.js is required to run the Angular development server and project tools. npm is included with Node.js and is used to install project dependencies.

Download the Node.js 24 LTS release from:

https://nodejs.org/

Verify the installation:

```powershell
node --version
npm --version
```

### Visual Studio Code

Visual Studio Code is the recommended editor for this project.

Download: https://code.visualstudio.com/

### Google Chrome

Google Chrome is used to run the Cypress end-to-end tests.

Download: https://www.google.com/chrome/

### Angular CLI

Angular CLI is used to create and manage Angular applications.

The project includes its own local Angular CLI dependency. A global installation is optional but convenient for running Angular CLI commands directly.

Install globally if needed:

```powershell
npm install -g @angular/cli
```

Verify:

```powershell
ng version
```

## 3. Clone the Repository

FamilyConnect is hosted on GitHub.

Repository: https://github.com/NBS192834/FamilyConnect.git

### Open PowerShell

Open a PowerShell terminal and navigate to the directory where you want to store your projects.

For example:

```powershell
cd D:\Repositories
```

If the directory does not exist, create it first:

```powershell
New-Item -ItemType Directory -Force -Path D:\Repositories
cd D:\Repositories
```

### Clone the Repository

Run:

```powershell
git clone https://github.com/NBS192834/FamilyConnect.git
```

If the repository is private, GitHub may ask you to authenticate. Complete the authentication using the Git credential manager or your configured GitHub authentication method.

### Open the Project Directory

```powershell
cd FamilyConnect
```

### Switch to the Development Branch

The current development branch is `version-0.1.0`.

```powershell
git switch version-0.1.0
```

Verify the current branch:

```powershell
git branch --show-current
```

The output should be:

```text
version-0.1.0
```

You are now inside the FamilyConnect project directory and ready to install its dependencies.

## 4. Install Dependencies

After cloning the repository and switching to the development branch, install the project dependencies.

### Verify the Project Directory

Make sure the terminal is inside the FamilyConnect project directory:

```powershell
Get-Location
```

The path should end with:

```text
D:\Repositories\FamilyConnect
```

### Install Dependencies

Run:

```powershell
npm ci
```

This command installs the exact dependency versions recorded in `package-lock.json`.

It is recommended to use `npm ci` for a clean and reproducible installation.

### Verify the Installation

Check the installed Angular CLI version:

```powershell
npx ng version
```

If the command completes successfully, the project dependencies are installed.

**Note:** If `npm ci` fails because files in `node_modules` are locked by a running process, stop the Angular development server and close any related terminal processes before trying again.

## 5. Run FamilyConnect Locally

After installing the dependencies, you can start the FamilyConnect development server.

### Start the Development Server

Open PowerShell in the FamilyConnect project directory and run:

```powershell
npm start
```

Angular will compile the application and start the development server.

### Open the Application

Open your browser and navigate to:

http://localhost:4200

The FamilyConnect application should appear in your browser.

### Live Reload

The Angular development server watches the project files.

When you make changes to supported source files, Angular recompiles the application and refreshes the browser automatically.

### Stop the Development Server

To stop the development server, focus the terminal where it is running and press:

```text
Ctrl + C
```

The server will stop, and the terminal will return to the PowerShell prompt.

## 6. Run Unit Tests

FamilyConnect uses Jest to run unit tests.

### Run Unit Tests

Open PowerShell in the FamilyConnect project directory and run:

```powershell
npm run test:unit
```

Jest will execute the unit tests and display the test results in the terminal.

### Run Unit Tests with Coverage

To run unit tests and generate a code coverage report, use:

```powershell
npm run test:unit:coverage
```

The coverage report will be displayed in the terminal and saved in the `coverage` directory.

### Test Results

A successful test run displays a summary showing the number of test suites and tests that passed.

If a test fails, review the error details in the terminal, correct the issue, and run the tests again.

## 7. Run End-to-End Tests

FamilyConnect uses Cypress for end-to-end testing. Gherkin is used to describe behavior-driven test scenarios.

### Start the Application

Open a PowerShell terminal in the FamilyConnect project directory and run:

```powershell
npm start
```

Keep this terminal open while running Cypress.

### Run End-to-End Tests

Open a second PowerShell terminal in the FamilyConnect project directory and run:

```powershell
npm run test:e2e
```

Cypress will launch Chrome and execute the configured end-to-end tests.

### Open Cypress Test Runner

To open the interactive Cypress Test Runner, run:

```powershell
npm run test:e2e:open
```

### Test Results

Cypress displays the test results in the terminal.

Screenshots and videos generated during test runs are stored in the Cypress output directories. These generated files are excluded from Git.

---

## 8. Check Code Formatting

FamilyConnect uses Prettier to maintain consistent code formatting.

### Check Formatting

Run the following command to check whether project files follow the configured formatting rules:

```powershell
npm run format:check
```

If formatting is correct, Prettier will report that the files are formatted.

### Automatically Format Files

To automatically format supported project files, run:

```powershell
npm run format
```

Review the changes after formatting.

---

## 9. Build the Application

Angular provides a production build command to compile and optimize the application.

### Create a Production Build

Run:

```powershell
npm run build
```

Angular will compile the application using the production build configuration.

### Build Output

The generated production files are placed in `dist/FamilyConnect`.

The build output is generated locally and is not committed to Git.

A successful build completes without compilation errors.

---

## 10. Complete Local Verification

Before considering local development verification complete, run the following checks from the FamilyConnect project directory.

### 1. Check Code Formatting

```powershell
npm run format:check
```

### 2. Run Unit Tests with Coverage

```powershell
npm run test:unit:coverage
```

### 3. Run End-to-End Tests

Ensure the Angular development server is running in another terminal, then run:

```powershell
npm run test:e2e
```

### 4. Create a Production Build

```powershell
npm run build
```

All checks should complete successfully before submitting changes for review.

GitHub Actions runs the configured checks automatically when changes are pushed to supported branches or when a pull request is opened.

---

## 11. Troubleshooting

### Dependencies Are Missing or Installation Fails

Make sure you are in the project directory and run:

```powershell
npm ci
```

If installation still fails, verify that Node.js and npm are installed:

```powershell
node --version
npm --version
```

### Port 4200 Is Already in Use

The Angular development server uses port 4200 by default.

Stop any existing development server using `Ctrl + C`, or start Angular on another port:

```powershell
npm start -- --port 4201
```

If using another port, open the matching URL in your browser.

### Cypress Cannot Connect to the Application

Make sure the Angular development server is running and the application is accessible at:

http://127.0.0.1:4200

Keep the development server terminal open while Cypress runs.

### Unit Tests Fail

Review the Jest error output in the terminal.

Check the failing test and the related application code, make the necessary correction, and run the unit tests again.

### Production Build Fails

Review the Angular compiler errors displayed in the terminal.

Correct the reported TypeScript, template, or configuration issues and run the build again.

---

## 12. Git Development Workflow

FamilyConnect uses Git for source control and GitHub for repository hosting.

### Check the Current Branch

Run:

```powershell
git branch --show-current
```

The current development branch for version 0.1.0 is:

```text
version-0.1.0
```

Development work should be performed on the appropriate version branch or an approved feature branch.

### Check Working Tree Status

Run:

```powershell
git status
```

This displays modified, added, and untracked files.

### Update the Version Branch

Switch to the version branch:

```powershell
git switch version-0.1.0
```

Update it from GitHub:

```powershell
git pull --rebase origin version-0.1.0
```

### Review Changes

Before creating a commit, review the changes:

```powershell
git diff
```

Check the working tree again:

```powershell
git status
```

Do not commit generated files, secrets, environment files, or local configuration containing sensitive information.

### Commit and Push Changes

Create commits and push changes only when authorized and when the intended branch has been confirmed.

Do not push development work directly to `master`. Follow the project's approved branch and review process.
