Feature: FEAT-000 BuildIQ Preview and App Hosting Foundation
  The preview foundation exposes a safe health endpoint and serves the packaged
  application entry with its build assets.

  @FEAT-000 @FAC-001
  Scenario: Preview health responds with the expected status document
    Given the FastAPI preview service is running
    When the health endpoint is requested
    Then the response status is HTTP 200
    And the response body is the health status document

  @FEAT-000 @FAC-002
  Scenario: Packaged entry renders and serves its referenced assets
    Given the packaged application build is available
    When the application entry page is opened directly
    Then the page renders the task list heading
    And every script and stylesheet referenced by the entry page loads successfully
    And each referenced asset response has an appropriate content type
    And a missing packaged asset responds with HTTP 404
