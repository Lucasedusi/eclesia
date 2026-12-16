import { css } from "styled-components";

export const desktopEntryStyles = css`
  .finance .desk-saved-toast {
    position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
    z-index: 110; border-radius: 12px; padding: 12px 20px; background: #0B3D32;
    color: white; font-weight: 600; pointer-events: none; box-shadow: 0 6px 18px #0B3D3226;
  }
  #finance-modal-root .finance-entry-drawer.entry-desktop {
    --finance-field-height: 44px;
    --gutter: 24px;
    padding: 0;
    [data-modal-header] {
      margin: 0; padding: 14px var(--gutter); align-items: center;
    }
    [data-modal-body] { margin: 0; flex: 1; min-height: 0; overflow: hidden; }
    .desktop-entry-form {
      display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr);
      height: 100%; padding: 0;
    }
    .desk-scroll {
      overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin;
      padding: 22px var(--gutter) 24px; scroll-padding-block: 16px;
      align-content: start; gap: 24px;
    }
    .finance-entry-fields, .finance-form-section {
      gap: 16px; margin: 0; min-width: 0;
    }
    .finance-form-section { padding: 0 !important; border: 0 !important; }
    .finance-section-title, .finance-form-section legend {
      border-top: 1px solid #E0EAE3; padding-top: 24px; margin: 10px 0 0;
    }
    .desk-payment, .desktop-person, .desk-data, .finance-person-search {
      display: grid; align-items: start; gap: 16px; grid-template-columns: repeat(2,minmax(0,1fr));
    }
    .desktop-person .finance-member-search, .desk-payment > .grid, .desk-data > .grid { display: contents; }
    .finance-person-search, .finance-member-choice, .desktop-person > :only-child,
    .desktop-person:has(.finance-member-choice) > [data-picker],
    .desktop-person:has(.finance-person-search):not(:has(.finance-member-search > [data-picker])) > [data-picker] {
      grid-column: 1 / -1;
    }
    .finance-member-choice button { max-width: none; white-space: nowrap; }
    .desktop-person [popover]:has(> .finance-member-results) {
      display: flex; flex-direction: column;
    }
    .finance-member-results:has([role=option]) {
      min-height: 0; grid-template-rows: auto minmax(58px, 1fr) auto;
    }
    .finance-member-results [role=status] { padding: 5px 9px; }
    .finance-member-results [role=listbox] {
      min-width: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin;
    }
    .finance-member-results [role=listbox]:not(:empty) {
      padding-block: 4px; scroll-padding-block: 4px;
    }
    .finance-member-results [role=option] {
      display: flex; align-items: center; gap: 10px; cursor: pointer; border-radius: 7px;
      font-size: 14px; font-weight: 500; color: #18352C;
    }
    .finance-member-results [role=option] small { color: #52695E; font-size: 12px; }
    .finance-member-results [role=option]:is(:hover,[aria-selected=true]) {
      background: #EDF7F0; color: #086345;
    }
    .finance-member-results .row {
      justify-content: space-between; padding: 6px 6px 0; border-top: 1px solid #E0EAE3;
    }
    .desk-payment .grid > *, .desk-data .grid > * { min-width: 0; }
    .desk-data :is([data-entry-field=amount], [data-entry-field=titheClassificationId]) {
      display: grid; grid-column: 1 / -1; min-width: 0;
    }
    .finance-money-field {
      --value-fg: #086345; --value-bg: #F2F9F5; --value-border: #AFD9C4;
    }
    [data-direction=EXPENSE] .finance-money-field {
      --value-fg: #A0213A; --value-bg: #FFF6F6; --value-border: #EAC1C9;
    }
    .desk-data .finance-money-field > span {
      left: 16px; font-size: 15px; font-weight: 600; color: var(--value-fg);
    }
    .desk-data .finance-money-field input {
      height: 58px; padding-left: 49px; font-size: 23px; font-weight: 650;
      color: var(--value-fg); background: var(--value-bg); border-color: var(--value-border);
      font-variant-numeric: tabular-nums;
    }
    .desk-data .finance-money-field input::placeholder { color: var(--value-fg); opacity: .68; }
    .desk-data .finance-money-field input:focus-visible { outline-color: var(--value-fg); }
    label, .finance-picker-field { gap: 6px; }
    .desk-scroll :is(select, input, textarea):focus-visible {
      outline: 2px solid #087F5B; outline-offset: 1px;
    }
    [data-entry-field][data-changed] :is(select,input), :is(input,textarea)[data-changed] {
      border-color: #26836B; background-color: #F1FAF6;
    }
    .entry-invalid {
      display: grid; gap: 5px; min-width: 0; align-content: start;
    }
    [data-entry-field=contributor].entry-invalid { grid-column: 1 / -1; }
    .entry-invalid > [role=alert] { padding: 0; color: #96333B; background: none; font-size: 13px; }
    .entry-invalid :is(input,select), .entry-invalid .finance-money-field input, textarea[aria-invalid=true] { border-color: #B5474D; }
    .desk-review { overflow-wrap: anywhere; font-size: 14px; gap: 12px; }
    .desk-confirm-title, .desk-original, .desk-changed {
      display: flex; align-items: center; gap: 6px;
    }
    .desk-confirm-title button {
      display: inline-grid; place-items: center; height: 32px; width: 32px; border-radius: 8px;
      background: transparent; cursor: pointer; border: 0; color: #086345;
    }
    .desk-confirm-title button:hover { background: #DCEDE4; }
    .desk-original { flex-wrap: wrap; color: #194B39; font-size: 13px; }
    .desk-original strong, .desk-review .desk-changed {
      display: inline-flex; align-items: center; color: #075C42; background: #D9F2E5;
      font-weight: 600; font-size: 12px; border-radius: 6px; width: fit-content; padding: 3px 8px;
    }
    .desk-comparison {
      display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 12px;
      border-top: 1px solid #DCE7DF; padding-top: 12px; font-size: 13px;
    }
    .desk-comparison strong { display: block; font-size: 15px; font-variant-numeric: tabular-nums; }
    .finance-entry-review-total { justify-content: space-between; }
    [data-direction=EXPENSE] .finance-entry-review-total strong { color: #A0213A; }
    textarea { min-height: 72px; }
    .desk-confirm-title { justify-content: space-between; }
    .finance-entry-saved { padding: 10px 14px; }
    .finance-saved-actions > * { min-height: 38px; }
    .desk-footer {
      padding: 12px var(--gutter) 16px; background: #FFF; border-top: 1px solid #DCE7DF;
      box-shadow: 0 -4px 16px #0B3D3208;
    }
    .finance-entry-actions { display: flex; flex-wrap: nowrap; gap: 10px; }
    .finance-entry-actions button {
      flex: 1; justify-content: center; min-height: 46px; padding: 8px 12px; white-space: nowrap;
    }
    .finance-entry-actions button:only-child { margin-left: auto; flex: 0 1 50%; }
    @media (max-height: 790px) {
      [data-modal-header] { padding-block: 12px; }
      .desk-scroll { padding-top: 16px; }
      .desk-payment, .desktop-person, .finance-entry-fields, .finance-form-section { gap: 14px; }
      .desk-footer { padding-block: 10px; }
    }
    /* Preserve a desktop draft if the window becomes narrow while editing. */
    @media (max-width: 700px) {
      --gutter: 14px;
      .desktop-person, .desk-data, .finance-person-search, .desk-payment { grid-template-columns: minmax(0,1fr); }
      .finance-entry-actions button { font-size: 13px; white-space: normal; padding-inline: 4px; }
      .finance-entry-actions svg { display: none; }
    }
  }
`;
