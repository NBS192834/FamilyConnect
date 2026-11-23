describe('FamilyConnect application', () => {
  beforeEach(() => {
    cy.visit('/');
  });

  it('should load the application successfully', () => {
    cy.get('app-root').should('exist');
    cy.get('h1').should('contain.text', 'Hello, FamilyConnect');
  });
});
