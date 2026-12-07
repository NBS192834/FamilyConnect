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

Then('the FamilyConnect header and Dashboard navigation should be visible', () => {
  cy.get('.app-header').should('be.visible');
  cy.contains('.brand-name', 'FamilyConnect').should('be.visible');
  cy.contains('.nav-item', 'Dashboard').should('be.visible');
  cy.get('.main-content').should('be.visible');
});
