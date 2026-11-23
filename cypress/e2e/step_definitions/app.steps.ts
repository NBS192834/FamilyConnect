import { Given, When, Then } from '@badeball/cypress-cucumber-preprocessor';

Given('the FamilyConnect application is available', () => {
  cy.request('/').its('status').should('equal', 200);
});

When('the user opens the application', () => {
  cy.visit('/');
});

Then('the application should load successfully', () => {
  cy.get('app-root').should('exist');
});

Then('the application title should be visible', () => {
  cy.get('h1').should('contain.text', 'Hello, FamilyConnect');
});
