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
    width: clamp(700px, 56vw, 840px);
    max-width: 100vw;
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
      padding: 16px var(--gutter); scroll-padding-block: 14px;
      align-content: start; gap: 14px;
    }
    .finance-entry-fields, .finance-form-section, .finance-person-search {
      gap: 12px; margin: 0; min-width: 0;
    }
    .finance-form-section { padding: 0 !important; border: 0 !important; }
    .finance-section-title, .finance-form-section legend {
      border-top: 1px solid #E0EAE3; padding-top: 12px; margin: 0;
    }
    .finance-form-section legend { margin-bottom: 0; }
    .desk-payment, .desktop-person, .desk-data, .desk-review-grid, .desk-comparison {
      display: grid; align-items: start; gap: 12px; grid-template-columns: repeat(2,minmax(0,1fr));
    }
    .desktop-person:has(.finance-member-search) .finance-member-search { display: contents; }
    .finance-person-search, .finance-member-results, .finance-member-choice { grid-column: 1 / -1; }
    .desktop-person > :only-child, .desktop-person:has(.finance-person-search):not(:has(.finance-member-search > [data-picker])) > [data-picker] {
      grid-column: 1 / -1;
    }
    .finance-member-results {
      max-height: 245px; overflow-y: auto; scroll-padding: 4px; scrollbar-width: thin;
    }
    .finance-member-choice button { max-width: none; white-space: nowrap; }
    .desk-payment > .grid, .desk-data > .grid { display: contents; }
    .desk-payment { grid-template-columns: 1fr 1fr 1.22fr 1.15fr; }
    .desk-data { grid-template-columns: minmax(140px,.75fr) repeat(2,minmax(0,1fr)); }
    .desk-data:has([data-entry-field=titheClassificationId]) { grid-template-columns: repeat(2,minmax(0,1fr)); }
    .desk-payment .grid > * { min-width: 0; }
    .desk-data .finance-money-field input { font-weight: 600; font-size: 16px; }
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
    .entry-invalid :is(input,select), textarea[aria-invalid=true] { border-color: #B5474D; }
    .desk-review { padding: 12px 16px; overflow-wrap: anywhere; }
    .desk-review-grid, .desk-comparison { grid-template-columns: repeat(3,minmax(0,1fr)); }
    .desk-review-grid { margin-top: 6px; gap: 16px; }
    .desk-review-part { display: grid; gap: 3px; font-size: 13px; }
    .desk-review-part small { color: #52695E; font-size: 12px; }
    .desk-review-part .finance-entry-review-items { display: block; border: 0; padding: 0; }
    .desk-review-label, .desk-confirm-title, .desk-original, .desk-changed {
      display: flex; align-items: center; gap: 6px;
    }
    .desk-review-label { min-height: 32px; justify-content: space-between; }
    .desk-review-label button, .desk-confirm-title button {
      display: inline-grid; place-items: center; height: 32px; width: 32px; border-radius: 8px;
      background: transparent; cursor: pointer; border: 0; color: #086345;
    }
    .desk-review-label button:hover, .desk-confirm-title button:hover { background: #DCEDE4; }
    .desk-original { flex-wrap: wrap; color: #194B39; font-size: 13px; }
    .desk-original strong, .desk-review-part .desk-changed {
      color: #075C42; background: #D9F2E5; padding: 3px 8px; width: fit-content; border-radius: 6px;
    }
    .desk-comparison { border-top: 1px solid #DCE7DF; padding-top: 10px; margin-top: 12px; font-size: 13px; }
    .desk-comparison strong { display: block; font-size: 15px; font-variant-numeric: tabular-nums; }
    textarea { min-height: 72px; }
    .desk-confirm-title { justify-content: space-between; }
    .finance-entry-saved { padding: 10px 14px; }
    .finance-saved-actions > * { min-height: 38px; }
    .desk-footer {
      padding: 12px var(--gutter) 16px; background: #FFF; border-top: 1px solid #DCE7DF;
      box-shadow: 0 -4px 16px #0B3D3208;
    }
    .finance-entry-review-total {
      display: flex; align-items: center; justify-content: space-between;
      border: 0; padding: 0 0 8px; gap: 10px; font-weight: 600;
    }
    .finance-entry-actions { display: flex; flex-wrap: nowrap; gap: 10px; }
    .finance-entry-actions button {
      flex: 1; justify-content: center; min-height: 46px; padding: 8px 12px; white-space: nowrap;
    }
    .finance-entry-actions button:only-child { margin-left: auto; flex: 0 1 50%; }
    @media (max-width: 1250px) {
      --gutter: 18px;
    }
    @media (max-height: 790px) {
      --finance-field-height: 40px;
      [data-modal-header] { padding-block: 12px; }
      .desk-scroll { padding-block: 12px; }
      .desk-scroll, .finance-entry-fields, .finance-form-section, .desktop-person { gap: 10px; }
      .finance-section-title, .finance-form-section legend { padding-top: 8px; }
      .desk-footer { padding-block: 8px 10px; }
      .desk-review { padding-block: 9px; }
      .desk-review-grid { margin-top: 2px; }
    }
    /* Preserve a desktop draft if the window becomes narrow while editing. */
    @media (max-width: 700px) {
      --gutter: 14px;
      .desktop-person, .desk-data, .desk-review-grid, .desk-payment { grid-template-columns: minmax(0,1fr); }
      .finance-entry-actions button { font-size: 13px; white-space: normal; padding-inline: 4px; }
      .finance-entry-actions svg { display: none; }
    }
  }
`;
