describe('FamilyConnect application', () => {
  beforeEach(() => {
    cy.visit('/');
  });

  it('should load the application successfully', () => {
    cy.get('app-root').should('exist');
    cy.get('.app-header').should('be.visible');
    cy.contains('.brand-name', 'FamilyConnect').should('be.visible');
    cy.contains('.nav-item', 'Dashboard').should('be.visible');
    cy.get('.main-content').should('be.visible');
  });
});
