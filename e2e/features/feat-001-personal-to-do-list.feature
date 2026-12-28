Feature: FEAT-001 Personal To-Do List
  A person manages a private browser to-do list with durable tasks, clear save
  failures, conflict protection, and theme switching.

  @FEAT-001 @FAC-001
  Scenario: First visit starts empty and adding a task creates the first active row
    Given My tasks is opened for the first time with no saved tasks
    When Send invoice is submitted from the add form
    Then the empty state is hidden
    And Send invoice appears as an active task
    And the add form is ready for another task with a clear input

  @FEAT-001 @FAC-002
  Scenario: Blank task attempts show validation until corrected
    Given My tasks is open with no saved tasks
    When the add form is submitted with empty text
    Then the task field shows Enter task text.
    And the task list is unchanged
    When the add form is submitted with only spaces
    Then the task field still shows Enter task text.
    And the task list is unchanged
    When Confirm Friday's delivery is typed
    Then the validation prompt is cleared
    When Confirm Friday's delivery is submitted
    Then Confirm Friday's delivery appears as an active task

  @FEAT-001 @FAC-003
  Scenario: Completing one task keeps it in place and leaves other statuses alone
    Given My tasks shows Send invoice and Confirm Friday's delivery as active tasks
    And File last month's receipts is already complete
    When Send invoice is marked complete
    Then Send invoice remains in the same position
    And Send invoice shows Complete instead of a completion action
    And Confirm Friday's delivery remains active
    And File last month's receipts remains complete

  @FEAT-001 @FAC-004
  Scenario: Reopening restores the saved mix of active and completed tasks
    Given My tasks has saved Follow up with tax preparer as active
    And Submit expense receipts has been saved as complete
    When the browser is closed and reopened to My tasks without clearing storage
    Then Follow up with tax preparer appears as active
    And Submit expense receipts appears as complete

  @FEAT-001 @FAC-005
  Scenario: Add write failure preserves the draft and previous saved list
    Given My tasks shows Confirm Friday's delivery as an active saved task
    And saving new tasks is blocked
    When Send invoice is submitted from the add form
    Then an add save error is shown
    And Send invoice remains in the add form
    And Send invoice is not added to the task list
    When saving is restored and My tasks is reloaded
    Then Confirm Friday's delivery is still the only visible saved task

  @FEAT-001 @FAC-006
  Scenario: Complete write failure leaves the task active after reload
    Given My tasks shows Send invoice as an active saved task
    And saving completions is blocked
    When Send invoice is marked complete
    Then a list save error is shown
    And Send invoice remains active
    When saving is restored and My tasks is reloaded
    Then Send invoice is still active

  @FEAT-001 @FAC-007
  Scenario Outline: Unreadable saved data blocks task changes without overwriting storage
    Given My tasks is opened while <saved data problem>
    When the page finishes trying to load saved tasks
    Then a load error is shown instead of the empty success state
    And the active and completed counts are absent
    And adding tasks is blocked
    And completing tasks is blocked
    And the saved task data is left unchanged
    When the saved data problem is fixed and My tasks is reloaded
    Then the previously saved tasks are restored
    And the dashboard shows 1 active and 1 completed

    Examples:
      | saved data problem              |
      | browser storage cannot be read  |
      | the saved task data is corrupt  |

  @FEAT-001 @FAC-008
  Scenario: Competing tabs warn the stale tab and recover after reload
    Given two tabs show Send invoice from the same saved revision
    When the first tab adds Confirm Friday's delivery
    And the second tab tries to complete Send invoice from its older view
    Then the second tab keeps its older visible list
    And the second tab still shows 1 active and 0 completed
    And the second tab warns that My tasks changed in another tab
    And further task changes are blocked in the second tab
    When the second tab reloads My tasks
    Then it shows Send invoice and Confirm Friday's delivery from the winning save
    And the second tab shows 2 active and 0 completed
    When the second tab completes Send invoice
    Then Send invoice is saved as complete

  @FEAT-001 @FAC-011
  Scenario: Empty list shows zero active and completed counts above the list
    Given My tasks is opened with no saved tasks
    When the page finishes loading the list
    Then the dashboard appears above the task list
    And the dashboard shows 0 active and 0 completed
    And the task list is empty

  @FEAT-001 @FAC-012
  Scenario: Adding a task increases only the active count without reloading
    Given My tasks is open with no saved tasks
    And the dashboard shows 0 active and 0 completed
    When Send invoice is submitted from the add form
    Then Send invoice appears as an active task
    And the dashboard shows 1 active and 0 completed
    And My tasks has not reloaded

  @FEAT-001 @FAC-013
  Scenario: Completing an active task moves one count from active to completed without reloading
    Given My tasks shows Send invoice as an active saved task
    And File last month's receipts has been saved as complete
    And the dashboard shows 1 active and 1 completed
    When Send invoice is marked complete
    Then Send invoice shows Complete instead of a completion action
    And the dashboard shows 0 active and 2 completed
    And My tasks has not reloaded

  @FEAT-001 @FAC-014
  Scenario: Rejected task changes leave both counts unchanged
    Given My tasks shows Send invoice as an active saved task
    And File last month's receipts has been saved as complete
    And the dashboard shows 1 active and 1 completed
    When the add form is submitted with empty text
    Then the dashboard still shows 1 active and 1 completed
    When the add form is submitted with only spaces
    Then the dashboard still shows 1 active and 1 completed
    When saving new tasks is blocked
    And Confirm Friday's delivery is submitted from the add form
    Then an add save error is shown
    And the dashboard still shows 1 active and 1 completed
    When saving completions is blocked
    And Send invoice is marked complete
    Then a list save error is shown
    And the dashboard still shows 1 active and 1 completed

  @FEAT-001 @FAC-015
  Scenario: Reopening restores one active and one completed count
    Given My tasks has saved Follow up with tax preparer as active
    And Submit expense receipts has been saved as complete
    When the browser is closed and reopened to My tasks without clearing storage
    Then Follow up with tax preparer appears as active
    And Submit expense receipts appears as complete
    And the dashboard shows 1 active and 1 completed

  @FEAT-001 @FAC-009
  Scenario Outline: Write lock failures refuse a valid task change without changing the list
    Given My tasks shows Send invoice as an active saved task
    And <lock failure> prevents exclusive saving
    When Confirm Friday's delivery is submitted from the add form
    Then a save error is shown
    And the displayed list still only shows Send invoice as active
    And the saved list still only contains Send invoice as active

    Examples:
      | lock failure                    |
      | the browser write lock is unavailable |
      | the browser write lock request fails  |

  @FEAT-001 @FAC-010
  Scenario: Theme changes preserve visible tasks and a draft
    Given My tasks is using the light theme
    And Send invoice is visible as an active task
    And Renew parking permit is typed but not submitted
    When Dark theme is selected
    Then My tasks uses the dark palette
    And Light theme is offered
    And Send invoice remains visible as active
    And Renew parking permit remains typed in the add form
    When Light theme is selected
    Then My tasks uses the light palette
    And Dark theme is offered
    And Send invoice remains visible as active
    And Renew parking permit remains typed in the add form
