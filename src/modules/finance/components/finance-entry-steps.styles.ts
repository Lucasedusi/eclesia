import { css } from "styled-components";

export const entryStepStyles = css`
  :is(.finance, #finance-modal-root) .entry-contents,
  :is(.finance, #finance-modal-root) [data-entry-field] {
    display: contents;
  }
  #finance-modal-root > :has(> :is(.entry-guided, .finance-mobile-surface)) {
    overflow: hidden;
    background: #FFF;
    padding: 0;
  }
  #finance-modal-root :is(.entry-guided, .finance-mobile-surface) {
    --drawer-inset: 16px;
    inset: 0;
    height: 100dvh;
    box-sizing: border-box;
    max-height: none;
    width: 100%;
    max-width: none;
    padding: calc(16px + var(--entry-top, 0px)) 16px
      max(0px, calc(100dvh - var(--entry-top, 0px) - var(--entry-height, 100dvh)));
    border-radius: 0;

    [data-modal-header] {
      padding: calc(8px + env(safe-area-inset-top)) 16px 8px;
      align-items: center;
    }
    [data-modal-header] h2 { font-size: 20px; }
    &.finance-unit-panel [data-modal-header] { display: none; }
    &.finance-filter-panel [data-modal-header] {
      margin: -16px -16px 0;
      background: #F0F7E9;
    }
    &.finance-filter-panel [data-modal-header] h2 { color: #194B39; }
    .finance-filter-draft {
      height: 100%;
      display: grid;
      grid-template: minmax(0, 1fr) auto / minmax(0, 1fr);
    }
    .finance-filter-draft .entry-step-row button { flex: 1; padding-inline: 6px; }
    .finance-filter-draft select { min-height: 48px; }
    [data-modal-header] button { min-width: 44px; min-height: 44px; }
    [data-modal-body] { flex: 1; overflow: hidden; margin: 0 -16px; }
    form.entry-steps {
      display: grid;
      grid-template-rows: auto minmax(0, 1fr) auto;
      grid-template-columns: minmax(0, 1fr);
      height: 100%;
      padding: 0;
      overflow-wrap: anywhere;
    }
    form.entry-correction { grid-template-rows: minmax(0, 1fr) auto; }
    form.entry-correction textarea { min-height: 84px; font-size: 16px; }
    form.entry-correction textarea::placeholder { color: #52695E; opacity: 1; }
    [hidden] { display: none !important; }
    .entry-progress {
      padding: 20px 16px;
      color: #365D4C;
      font-size: 13px;
      border-bottom: 1px solid #E3EAE6;
    }
    .entry-progress > div { display: flex; gap: 6px; justify-content: space-between; }
    .entry-progress i {
      margin-top: 12px;
      flex: 1;
      height: 5px;
      background: #E3EAE6;
      border-radius: 4px;
    }
    .entry-progress i[data-filled="true"] { background: #087F5B; }
    .entry-scroll {
      overflow-y: auto;
      overscroll-behavior: contain;
      align-content: start;
      grid-template-columns: minmax(0, 1fr);
      padding: 18px max(16px,env(safe-area-inset-right)) 18px max(16px,env(safe-area-inset-left));
      scroll-padding-block: 12px;
    }
    .entry-scroll, .finance-entry-fields, .grid, .finance-form-section { gap: 16px; }
    [data-entry-options] {
      position: absolute;
      inset: 0;
      z-index: 5;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      background: #FFF;
      overflow: hidden;
      overscroll-behavior: contain;
      overflow-wrap: anywhere;
      padding-top: var(--entry-top, 0px);
      padding-bottom: max(0px, calc(100dvh - var(--entry-top, 0px) - var(--entry-height, 100dvh)));
      --left: max(16px, env(safe-area-inset-left));
      --right: max(16px, env(safe-area-inset-right));
    }
    [data-entry-options] button {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      padding: 0;
      flex-shrink: 0;
      background: transparent;
      border: 0;
      border-radius: 8px;
      color: #194B39;
    }
    [data-entry-options] button:active { background: #DCE7DF; }
    [data-entry-options] :is(button, input):focus-visible {
      outline: 2px solid #087F5B;
      outline-offset: -2px;
    }
    .entry-options-header {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #F0F7E9;
      color: #194B39;
      padding: calc(8px + env(safe-area-inset-top)) var(--right) 8px calc(var(--left) - 8px);
    }
    .entry-options-header h3 { margin: 0; font-size: 18px; line-height: 1.3; }
    .entry-options-search {
      position: relative;
      display: flex;
      align-items: center;
      margin: 16px var(--right) 0 var(--left);
      color: #52695E;
    }
    .entry-options-search > svg { position: absolute; left: 12px; pointer-events: none; }
    .entry-options-search button { position: absolute; right: 2px; }
    .entry-options-search input {
      width: 100%;
      min-width: 0;
      min-height: 48px;
      padding-inline: 40px 46px;
      border-color: #728E80;
      font-size: 16px;
      appearance: none;
      scroll-margin: 0;
    }
    .entry-options-search input::placeholder { color: #52695E; opacity: 1; }
    .entry-options-search input::-webkit-search-cancel-button { display: none; }
    .entry-options-status {
      padding: 12px var(--right) 8px var(--left);
      color: #52695E;
      font-size: 13px;
      line-height: 1.45;
    }
    .entry-options-list {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      outline: none;
      padding: 0 var(--right) calc(16px + env(safe-area-inset-bottom)) var(--left);
    }
    .entry-options-letter {
      padding: 8px 12px;
      font-size: 13px;
      font-weight: 700;
      color: #365D4C;
      background: #F5F8F6;
      border-radius: 8px;
    }
    .entry-options-list [role="option"] {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: 52px;
      padding: 12px;
      gap: 12px;
      line-height: 1.45;
      font-size: 16px;
      color: #223B31;
      border-bottom: 1px solid #E3EAE6;
      cursor: pointer;
    }
    .entry-options-list svg { flex-shrink: 0; }
    .entry-options-list [aria-selected="true"] {
      background: #EDF6EF;
      border-radius: 8px;
      color: #076445;
      font-weight: 600;
    }
    .entry-options-list [role="option"]:active { background: #E3EAE6; }
    .entry-options-list:focus-visible [data-active="true"] {
      outline: 2px solid #087F5B;
      outline-offset: -2px;
      border-radius: 8px;
    }
    .finance-person-search { grid-template-columns: minmax(0, 1fr); }
    .finance-member-results .finance-skeleton-block {
      grid-template-columns: minmax(0, 1fr) auto;
      min-height: 64px;
      padding: 9px 12px;
      border: 1px solid #DCE7DF;
      border-radius: 8px;
      --placeholder: #C6D9CE;
    }
    .finance-member-results .finance-skeleton-block > span {
      order: 1;
      width: 20px;
      height: 20px;
      border-radius: 50%;
    }
    .finance-member-results .finance-skeleton-block i {
      display: block;
      background: var(--placeholder);
      border-radius: 4px;
    }
    .entry-saved-mobile.notice { padding: 4px 10px 12px; }
    .entry-saved-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
    }
    .entry-saved-title button {
      display: grid;
      place-items: center;
      flex: 0 0 44px;
      height: 44px;
      border: 0;
      background: transparent;
      color: inherit;
      cursor: pointer;
    }
    .entry-receipt-actions {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      margin-top: 4px;
    }
    .entry-receipt-actions > :is(a,button) {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      min-width: 0;
      padding: 8px 4px;
      border: 1px solid #BDCFC5;
      border-radius: 8px;
      background: #FFF;
      color: #176348;
      font-size: 13px;
      font-weight: 550;
      text-decoration: none;
    }
    .entry-receipt-actions > :is(a,button):active { background: #EAF4EE; }
    .entry-receipt-actions .thermal-print-status {
      justify-content: center;
      text-align: center;
    }
    .entry-receipt-actions .thermal-print-status button { width: 100%; font-weight: 500; }
    .entry-receipt-actions > :is(div,small) { grid-column: 1 / -1; min-height: 0; }
    .entry-heading h3 {
      margin: 0;
      font-size: 19px;
      font-weight: 650;
      line-height: 1.3;
      color: #18352C;
      outline: none;
    }
    .entry-heading span { display: block; margin-top: 6px; font-size: 14px; color: #52695E; }
    .finance-form-section { margin: 0; border: 0 !important; padding: 0 !important; }
    .finance-form-section .grid:not(:has(> *)) { display: none; }
    label { font-size: 13px; }
    input, select, textarea { font-size: 16px; scroll-margin-block: 12px; }
    .entry-invalid { display: grid; align-content: start; gap: 6px; }
    .entry-invalid > [role="alert"] { padding: 0; background: none; color: #96333B; }
    .entry-invalid :is(input, select) { border-color: #B5474D; }
    .finance-money-field > input {
      padding: 12px 12px 12px 48px;
      height: 66px;
      font-size: clamp(20px, 6vw, 26px);
      font-weight: 600;
    }
    .finance-money-field > span { color: #365D4C; font-size: 17px; }
    details > summary {
      padding-block: 12px;
      min-height: 44px;
      color: #176348;
      font-size: 14px;
      font-weight: 550;
    }
    .entry-check {
      border: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 12px;
      grid-template-columns: minmax(0, 1fr);
    }
    .entry-check-total {
      display: grid;
      gap: 3px;
      padding: 14px 16px;
      border-radius: 14px;
      background: #F0F7E9;
      color: #194B39;
      font-size: 14px;
    }
    .entry-check-total { text-align: center; }
    .entry-check-total strong { font-size: 26px; font-variant-numeric: tabular-nums; }
    .entry-check-total[data-expense="true"] { color: #923840; background: #FBEFF0; }
    .entry-check section {
      display: grid;
      gap: 4px;
      padding: 8px 14px 14px;
      border: 1px solid #DCE7DF;
      border-radius: 14px;
      font-size: 14px;
      line-height: 1.5;
    }
    .entry-review-head { display: flex; align-items: center; gap: 8px; justify-content: space-between; }
    .entry-review-head h4 { margin: 0; color: #52695E; font-size: 13px; }
    .entry-review-head button { min-height: 44px; border-color: transparent; padding: 6px; }
    .entry-step-actions {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 8px;
      padding: 12px max(16px,env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));
      border-top: 1px solid #DCE7DF;
      background: #FFF;
    }
    .entry-step-row { display: flex; gap: 10px; }
    .entry-step-row button:last-child { flex: 1; }
    .entry-step-actions button {
      min-width: 0;
      min-height: 48px;
      padding: 10px 14px;
      gap: 8px;
      font-size: 15px;
      white-space: normal;
    }
    &[data-entry-compact] {
      .entry-options-header { padding-block: env(safe-area-inset-top) 0; }
      .entry-options-search { margin-top: 8px; }
      .entry-options-status { padding-block: 6px; }
      [data-modal-header] { padding-block: 2px; }
      [data-modal-header] h2 { font-size: 17px; }
      .entry-progress, .entry-step-actions { padding-block: 6px; }
      .entry-progress i { margin-top: 6px; height: 4px; }
      .entry-step-actions button { min-height: 44px; padding-block: 6px; }
      .entry-scroll { padding-block: 8px; }
    }
    &[data-entry-searching] {
      .entry-step-actions { display: none; }
      .finance-person-search, .finance-congregation-search { display: contents; }
      .finance-person-query {
        position: sticky;
        top: 0;
        z-index: 1;
        background: #FFF;
        padding-bottom: 6px;
      }
      .finance-member-search { gap: 8px; }
      .finance-member-search .finance-member-results {
        display: grid;
        align-content: start;
        min-height: max(0px, calc(var(--entry-height) - 170px));
      }
    }
    @media (min-width: 600px) {
      .entry-step-actions:has(> button + button) { grid-template-columns: 1fr 1fr; }
    }
  }
`;
