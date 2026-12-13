## ADDED Requirements

### Requirement: Control feedback
The application SHALL use themed PrimeVue controls and decorative Lucide icons with accessible text labels.

#### Scenario: Keyboard and pointer
- **WHEN** a user focuses a field or presses a button
- **THEN** the control displays a visible state without changing layout

### Requirement: Financial input
The application SHALL preserve raw financial input and respect reduced motion.

#### Scenario: Decimal editing
- **WHEN** a user enters a decimal comma, zero or an empty value
- **THEN** the model receives the corresponding original string

#### Scenario: Reduced motion
- **WHEN** reduced motion is enabled
- **THEN** controls and recalculated totals update without animation

### Requirement: PrimeVue controls across screens
The application SHALL use PrimeVue for user input, action buttons, segmented choices, collapsible panels, dialogs, confirmation and timeline navigation.

#### Scenario: Draft editing
- **WHEN** a user selects a start date, time zone, bonus and eligibility and reloads the draft
- **THEN** the selections persist with the same calendar day regardless of browser time zone

#### Scenario: Destructive action
- **WHEN** a user cancels the draft reset in ConfirmDialog
- **THEN** the existing terms and costs remain unchanged

#### Scenario: Keyboard navigation
- **WHEN** a user presses End and Home on the timeline slider
- **THEN** the simulation seeks to day 14 and back to the initial state
