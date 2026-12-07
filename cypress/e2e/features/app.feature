Feature: FamilyConnect application

  Scenario: Open the FamilyConnect application
    Given the FamilyConnect application is available
    When the user opens the application
    Then the application should load successfully
    And the FamilyConnect header and Dashboard navigation should be visible
