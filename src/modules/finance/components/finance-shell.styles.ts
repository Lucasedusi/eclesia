"use client";
import styled, { createGlobalStyle } from "styled-components";

import { desktopEntryStyles } from "./finance-desktop-entry.styles";
import { entryStepStyles } from "./finance-entry-steps.styles";

export const FinanceStyles = createGlobalStyle`

 :is(.finance,#finance-modal-root) .finance-mobile-only{display:none}
 :is(.finance,#finance-modal-root) .finance-detail-actions,:is(.finance,#finance-modal-root) .finance-cancellation-actions{display:contents}
 :is(.finance,#finance-modal-root) .finance-selected-person.notice{display:grid;grid-template-columns:minmax(0,1fr) 44px;gap:12px;align-items:center}
 :is(.finance,#finance-modal-root) .finance-selected-person-identity{display:flex;align-items:center;gap:10px;min-width:0}
 :is(.finance,#finance-modal-root) .finance-selected-person-identity svg{flex-shrink:0}
 :is(.finance,#finance-modal-root) .finance-selected-person-identity strong{min-width:0;overflow-wrap:anywhere}
 :is(.finance,#finance-modal-root) button.finance-selected-person-remove{width:44px;height:44px;min-width:44px;padding:0;justify-content:center}
 :is(.finance,#finance-modal-root) .finance-member-search{min-width:0;gap:12px}
 :is(.finance,#finance-modal-root) .finance-member-results{display:grid;gap:6px;min-width:0}
 :is(.finance,#finance-modal-root) .finance-member-results:not(:has(> :not(:empty))){display:none}
 :is(.finance,#finance-modal-root) .finance-member-results [data-member-option]{
   justify-content:space-between;text-align:left;height:auto;min-height:48px;white-space:normal;padding:9px 12px;
   line-height:1.35;min-width:0;overflow-wrap:anywhere
 }
 :is(.finance,#finance-modal-root) .finance-member-results [data-member-option]:focus-visible{outline:2px solid #087F5B;outline-offset:1px;background:#EDF7F0}
 :is(.finance,#finance-modal-root) .finance-member-results [data-member-option] svg{flex-shrink:0}
 :is(.finance,#finance-modal-root) .finance-member-results small,
 :is(.finance,#finance-modal-root) .finance-member-choice small,
 :is(.finance,#finance-modal-root) .finance-entry-review dd small{display:block;font-weight:400;margin-top:3px;overflow-wrap:anywhere}
 :is(.finance,#finance-modal-root) .finance-member-choice.notice{grid-template-columns:minmax(0,1fr) auto;gap:8px}
 :is(.finance,#finance-modal-root) .finance-member-choice button{min-height:44px;padding:6px 10px;max-width:96px;white-space:normal}
 :is(.finance,#finance-modal-root) .finance-member-choice .finance-selected-person-identity > span{min-width:0;overflow-wrap:anywhere}
 :is(.finance,#finance-modal-root) .finance-entry-saved.notice{display:block;overflow-wrap:anywhere}
 :is(.finance,#finance-modal-root) .finance-entry-saved .finance-secondary-link{padding:8px 10px}
 :is(.finance,#finance-modal-root) .finance-saved-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px}
 :is(.finance,#finance-modal-root) .finance-saved-actions > *{min-height:44px;max-width:100%;box-sizing:border-box}
 #finance-modal-root .finance-cancellation-scope{display:grid;gap:10px;margin:0;padding:0;border:0;min-width:0}
 #finance-modal-root .finance-cancellation-scope legend{margin-bottom:12px;font-size:14px;font-weight:600}
 #finance-modal-root .finance-cancellation-scope label{display:flex;align-items:center;gap:10px;min-height:48px;padding:10px 12px;border:1px solid #DCE7DF;border-radius:10px;cursor:pointer}
 #finance-modal-root .finance-cancellation-scope label:has(:checked){background:#EDF7F0;border-color:#6B9F89}
 #finance-modal-root .finance-cancellation-scope input[type=radio]{width:18px;min-height:18px;height:18px;padding:0;flex-shrink:0;accent-color:#087F5B}
 #finance-modal-root .finance-cancellation-scope p{margin:0;padding:12px;border-radius:10px;background:#F5F8F6;line-height:1.5}


 :is(.finance,#finance-modal-root) .finance-payable-fields{border:0;padding:0;margin:0;min-width:0}
 .finance .finance-daily-shortcut{display:inline-flex;align-items:center;gap:7px;font-size:13px;color:#087F5B;text-decoration:none}
 .finance .finance-daily-shortcut{box-sizing:border-box;height:48px;padding:10px 14px;border:1px solid #C8DBD0;border-radius:8px;background:white;white-space:nowrap}
 .finance .finance-daily-shortcut:hover{background:#EDF7F0}
 .finance .finance-daily {container-type:inline-size}
 .finance .finance-daily-heading {
   display: flex;
   align-items: center;
   justify-content: space-between;
   gap: 16px;
 }
 .finance .finance-daily-controls {
   display: grid;
   grid-template-columns: auto minmax(145px, .75fr) minmax(215px, 1.25fr) auto;
   align-items: center;
   gap: 8px;
   width: min(68%, 700px);
   flex-shrink: 0;
 }
 .finance .finance-daily-day-actions { display: inline-flex; align-items: center; }
 .finance .finance-daily-day-actions button { min-width: 32px; padding: 6px; }
 .finance .finance-daily-heading .finance-daily-control {
   display: inline-flex;
   align-items: center;
   gap: 8px;
   box-sizing: border-box;
   width: 100%;
   min-width: 0;
   border: 1px solid #b8d2c4;
   border-radius: 8px;
   padding: 10px 14px;
   color: #096548;
   text-decoration: none;
   font-weight: 600;
   font-size: 13px;
 }
 .finance .finance-daily-report-trigger{height:48px;padding:10px 14px}
 .finance .finance-daily-heading .finance-picker-field .finance-daily-control{padding-inline-end:44px}
 @container (max-width:860px){
   .finance .finance-daily-heading{align-items:stretch;flex-direction:column}
   .finance .finance-daily-controls{width:100%}
 }
 @container (max-width:620px){
   .finance .finance-daily-controls{grid-template-columns:minmax(145px,.75fr) minmax(215px,1.25fr)}
   .finance .finance-daily-day-actions,.finance .finance-daily-report-trigger{grid-column:1/-1;justify-self:start}
   .finance .finance-daily-report-trigger{justify-self:end}
 }
 @container (max-width:375px){
   .finance .finance-daily-controls{grid-template-columns:minmax(0,1fr)}
 }

 #finance-modal-root .finance-daily-report-dialog {
   height: 540px;
   display: grid;
   grid-template-rows: auto minmax(0, 1fr) auto;
 }
 #finance-modal-root .finance-daily-report-fields,#finance-modal-root .finance-daily-report-types{border:0;margin:0;padding:0;min-width:0}
 #finance-modal-root .finance-daily-report-types{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
 #finance-modal-root .finance-daily-report-types legend{font-size:13px;font-weight:600;margin-bottom:8px}
 #finance-modal-root .finance-daily-report-types label{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid #cfdbd3;border-radius:8px;cursor:pointer}
 #finance-modal-root .finance-daily-report-types label:has(:checked){background:#eff8f2;border-color:#148361}
 #finance-modal-root .finance-daily-report-types input{accent-color:#087c59}
 #finance-modal-root .finance-report-link{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;border-radius:8px;color:#096548;font-weight:600;text-decoration:underline}
 #finance-modal-root .finance-daily-report-types strong{font-weight:700}
 #finance-modal-root .finance-daily-report-types small{display:block;font-weight:400}
 .finance .finance-daily-filters{margin:0;padding:0;border:0;min-width:0;display:grid;gap:12px;justify-items:start}
 .finance .finance-daily-filterbar,.finance .finance-daily-advanced{display:grid;grid-template-columns:minmax(160px,2fr) minmax(125px,1fr) auto auto;align-items:end;gap:12px;width:100%}
 .finance .finance-daily-advanced{grid-template-columns:repeat(3,minmax(0,1fr))}
 .finance .finance-daily-advanced[hidden],.finance .finance-daily-mobile-list{display:none}
 .finance .finance-daily-table th.money{text-align:right}
 .finance .finance-daily-table td{overflow-wrap:anywhere}
 @media(max-width:760px){
   .finance .finance-overview .finance-overview-titlebar{display:contents}
   .finance .finance-daily-heading{align-items:stretch;flex-direction:column;gap:8px}
   .finance .finance-daily-report-trigger{grid-column:1/-1;justify-self:end}
   .finance .finance-daily-day-actions{grid-column:1/-1;justify-self:start}
   .finance .finance-daily .finance-overview-summaries{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
   .finance .finance-daily-filterbar{grid-template-columns:repeat(2,minmax(0,1fr))}
   .finance .finance-daily-filterbar button{padding:8px 10px;white-space:nowrap}
   .finance .finance-daily-advanced{grid-template-columns:1fr}
   .finance .finance-daily-table{display:none}
   .finance .finance-daily-mobile-list{display:grid;list-style:none;padding:0;margin:0}
   .finance .finance-daily-mobile-list li{display:grid;gap:4px;border-top:1px solid #EDF2EF;padding:12px 0;overflow-wrap:anywhere}
   .finance .finance-daily-mobile-list li .row{align-items:baseline}
 }
 .finance .finance-desktop-notice{justify-items:start}
 .finance .finance-desktop-notice>svg{color:#087F5B}
 .finance .finance-payable-filters{display:grid;grid-template-columns:minmax(140px,1.8fr) minmax(140px,1.1fr) minmax(135px,1.4fr) minmax(115px,1fr) max-content;gap:14px;align-items:end}
 .finance .finance-payables-context .finance-single-unit{grid-column:1/-1}
 .finance .finance-payable-filters>:is(label,.finance-picker-field){min-width:0}
 .finance .finance-payable-filters input,.finance .finance-payable-filters select{min-width:0;max-width:100%}
 .finance .finance-payable-filters .finance-search-input{display:block}
 .finance .finance-payable-tabs-bar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding-top:4px}
 .finance .finance-payable-tabs-bar .tabs button[aria-selected=true]{background:#EDF5EF;color:#176348;font-weight:500;border-color:#D9E7DD}
 .finance .finance-payable-period.badge{background:#EDF5EF;color:#176348;font-weight:500;font-size:12px;padding:7px 12px;max-width:100%}
 .finance .finance-payables-heading{gap:18px}
 .finance .finance-payable-heading-actions{gap:8px}
 .finance .finance-payable-table{width:100%;table-layout:fixed}
 .finance .finance-payable-date-column{width:19%}
 .finance .finance-payable-amount-column{width:17%}
 .finance .finance-payable-status-column{width:14%}
 .finance .finance-payable-actions-column{width:182px}
 .finance .finance-payable-table td{vertical-align:middle;overflow-wrap:anywhere}
 .finance .finance-payable-table th:last-child{text-align:right}
 .finance .finance-payable-table small{display:block;margin-top:5px}
 .finance .finance-payable-name{border:0;background:none;color:inherit;padding:0;text-align:left;font:inherit;font-weight:600;cursor:pointer;overflow-wrap:anywhere}
 .finance .finance-payable-table .finance-payable-row-actions{position:relative;justify-content:flex-end;flex-wrap:nowrap;gap:8px}
 .finance .finance-payable-row-actions>button{white-space:nowrap}
 .finance .finance-payable-table .finance-payable-menu>button{width:44px;min-width:44px;padding-left:0;padding-right:0}
 :is(.finance,#finance-modal-root) .badge.payable-overdue{color:#9C3238;background:#FCEDEE}
 :is(.finance,#finance-modal-root) .badge.payable-today{color:#885719;background:#FFF3D9}
 :is(.finance,#finance-modal-root) .badge.payable-pending{color:#526775;background:#EEF2F5}
 :is(.finance,#finance-modal-root) .badge.payable-paid{color:#176348;background:#EDF5EF}
 .finance .finance-payable-menu{position:relative}
 .finance .finance-payable-menu-items{position:absolute;right:0;top:100%;z-index:10;display:grid;min-width:190px;background:white;border:1px solid #CFDCD3;border-radius:10px;box-shadow:0 6px 24px #18352C20;padding:6px}
 .finance .finance-payable-menu-items button{display:flex;align-items:center;gap:10px;border:0;background:transparent;text-align:left;padding:12px;font:inherit;cursor:pointer;border-radius:6px}
 .finance .finance-payable-menu-items svg{flex-shrink:0}
 .finance .finance-payable-menu-items button:hover{background:#EDF5EF}
 #finance-modal-root .finance-payable-copy h2,#finance-modal-root .finance-payable-copy strong{font-weight:700}
 #finance-modal-root .finance-payable-copy-pagination{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;font-size:12px;color:#6D7F76}
 #finance-modal-root .finance-payable-copy-pagination button{min-height:36px;padding:6px 10px;font-size:12px}
 #finance-modal-root .finance-payable-copy-pagination span{white-space:nowrap}
 #finance-modal-root .finance-payable-copy-choice{display:flex;align-items:center;gap:12px;border:1px solid #E3EAE6;border-radius:10px;padding:14px;min-width:0}
 #finance-modal-root .finance-payable-copy-choice small{display:block;margin-top:6px;font-weight:400}
 #finance-modal-root .finance-payable-copy-choice span,#finance-modal-root .finance-payable-detail{overflow-wrap:anywhere;min-width:0}
 #finance-modal-root .finance-payable-detail-heading{display:grid;justify-items:start;gap:12px;padding-bottom:22px;border-bottom:1px solid #E3EAE6}
 #finance-modal-root .finance-payable-detail-heading h2{font-size:23px;font-weight:600;line-height:1.35;letter-spacing:-.4px;margin:0}
 #finance-modal-root .finance-payable-detail-amount{font-size:21px;font-weight:500;font-variant-numeric:tabular-nums;color:#176348}
 #finance-modal-root .finance-payable-detail-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 18px;margin:0;padding:2px 0 6px}
 #finance-modal-root .finance-payable-detail-fields dt{font-size:12px;color:#6D7F76;font-weight:400;line-height:1.4}
 #finance-modal-root .finance-payable-detail-fields dd{font-size:14px;font-weight:500;color:#18352C;margin:6px 0 0;line-height:1.6}
 #finance-modal-root .finance-payable-detail-notes{grid-column:1/-1;white-space:pre-wrap}
 @media(max-width:1100px){
  .finance .finance-payable-filters{grid-template-columns:repeat(3,minmax(0,1fr)) max-content}
  .finance .finance-payable-filters>:is(label,.finance-picker-field):first-child{grid-column:1/-1}
 }
 @media(max-width:767px){
  .finance .finance-payable-filters{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 12px}
  .finance .finance-payable-filters>button{justify-self:end}
  .finance .finance-payable-table colgroup{display:none}
  .finance .finance-payable-table .finance-payable-row-actions{justify-content:flex-start}
  .finance .finance-payable-table .finance-payable-menu{position:static}
  .finance .finance-payables-heading,.finance .finance-payable-heading-actions{width:100%}
  .finance .finance-payable-heading-actions{display:grid;grid-template-columns:minmax(0,1fr)}
  .finance .finance-payable-heading-actions>button{width:100%;min-height:44px}
  .finance .finance-payable-tabs-bar{align-items:flex-start}
  .finance .finance-payable-period.badge{font-size:11px}
 }
 @media(max-width:360px){
  .finance .finance-payable-filters{grid-template-columns:minmax(0,1fr) max-content}
  .finance .finance-payable-filters>:is(label,.finance-picker-field){grid-column:1/-1}
  .finance .finance-payable-filters>:is(label,.finance-picker-field):nth-child(4){grid-column:1}
  .finance .finance-payable-filters>button{grid-column:2}
  #finance-modal-root .finance-payable-detail-fields{grid-template-columns:minmax(0,1fr)}
 }
 .finance,#finance-modal-root{--finance-field-height:48px;--finance-featured-gradient:linear-gradient(120deg,#0B3D32,#087F5B);color:#18352C;font-family:var(--font-app),sans-serif}
 .finance h1{font-size:28px;font-weight:600;letter-spacing:-.8px;margin:0}.finance h2{font-size:18px;font-weight:500;margin:0}.finance h3{font-size:15px;font-weight:500;margin:0}.finance p{line-height:1.6}
 .finance .muted,#finance-modal-root .muted{color:#6D7F76;font-size:13px}.finance .eyebrow{font-size:11px;letter-spacing:1.6px;text-transform:uppercase;font-weight:600;color:#6D7F76}
 .finance .stack,#finance-modal-root .stack{display:grid;gap:18px}.finance .row,#finance-modal-root .row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.finance .spread{justify-content:space-between}
 .finance .stack>*,.finance .grid>*,#finance-modal-root .stack>*,#finance-modal-root .grid>*{min-width:0}
 .finance .grid,#finance-modal-root .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:18px}
 :is(.finance,#finance-modal-root) .finance-entry-dates{align-items:start}
 .finance .card,#finance-modal-root .card{background:white;border:1px solid #E3EAE6;border-radius:18px;padding:24px;box-shadow:0 3px 12px #18352c03}
 .finance .amount{font-variant-numeric:tabular-nums;font-size:28px;letter-spacing:-.8px;font-weight:500}.finance .positive{color:#087F5B}.finance .negative{color:#B5474D}
 .finance .badge,#finance-modal-root .badge{display:inline-flex;align-items:center;gap:6px;border-radius:50px;padding:5px 10px;background:#EDF5EF;color:#176348;font-size:11px;font-weight:500}
 .finance label,#finance-modal-root label{display:grid;gap:8px;font-size:12px;font-weight:600;color:#52695E}
 :where(.finance,#finance-modal-root) :is(input,select,textarea):where(:not([type=checkbox],[type=radio],[type=hidden],[type=file],[type=button],[type=submit],[type=reset])) {
   box-sizing:border-box;width:100%;height:var(--finance-field-height);min-height:var(--finance-field-height);padding:10px 12px;border:1px solid #CFDCD3;border-radius:8px;background:white;color:#18352C;font:inherit;font-size:14px;font-weight:400;
 }
 .finance textarea,#finance-modal-root textarea,.finance select[multiple],#finance-modal-root select[multiple]{height:auto}
 .finance input:focus-visible,.finance select:focus-visible,.finance textarea:focus-visible,#finance-modal-root input:focus-visible,#finance-modal-root select:focus-visible,#finance-modal-root textarea:focus-visible{outline:1px solid #6B9F89;outline-offset:-1px;border-color:#6B9F89;box-shadow:inset 0 0 0 1px #6B9F8920}
 .finance label.check,#finance-modal-root label.check{display:flex;align-items:center;gap:9px}.finance input[type=checkbox],#finance-modal-root input[type=checkbox]{accent-color:#087F5B;width:17px;height:17px}
 .finance .table-scroll{position:relative;overflow-x:auto;min-width:0;max-width:100%}.finance table{width:100%;border-collapse:collapse;font-size:13px;text-align:left}.finance th{color:#6D7F76;font-size:11px;font-weight:500;text-transform:uppercase;letter-spacing:.6px;background:#F8FAF9}.finance th,.finance td{padding:15px 12px;border-bottom:1px solid #EDF2EF}.finance td.money{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.finance tbody tr:last-child td{border-bottom:0}.finance tbody tr:hover{background:#FAFCFB}
 .finance .empty{padding:48px 24px;text-align:center;color:#6D7F76;display:grid;justify-items:center;gap:12px}.finance .empty>svg{color:#8CA297}.finance .tabs{display:flex;gap:8px;flex-wrap:wrap}.finance .tabs button{padding:10px 14px;border-radius:8px;border:1px solid #E3EAE6;background:white;color:#52695E;font:inherit;font-size:13px;cursor:pointer}.finance .tabs button[aria-pressed=true]{background:#0B3D32;color:white;border-color:#0B3D32}
 .finance [role=alert],#finance-modal-root [role=alert]{background:#FBEFF0;color:#923840;padding:12px 16px;border-radius:8px;font-size:13px}.finance [role=status],#finance-modal-root [role=status]{font-size:13px}.finance .notice,#finance-modal-root .notice{padding:14px 16px;background:#F0F7E9;border-radius:10px;font-size:13px;line-height:1.6; justify-content:space-between;display:flex;align-items:center;gap:12px}.finance .notice .muted,#finance-modal-root .notice .muted{color:#6D7F76;font-size:12px}.finance .notice button,#finance-modal-root .notice button{min-width:44px;min-height:44px}
 #finance-modal-root .finance-drawer{position:fixed;right:0;top:0;bottom:0;max-height:100dvh;height:100dvh;border-radius:20px 0 0 20px;max-width:min(650px,100vw);width:650px}

 .finance .finance-desktop-transactions tbody tr{cursor:pointer}
 @media(min-width:761px){
   #finance-modal-root .finance-transaction-details [data-modal-header]{align-items:center;gap:8px}
   #finance-modal-root .finance-transaction-details [data-modal-header]>button{width:44px;height:44px;margin:0}
   #finance-modal-root .finance-transaction-details [data-modal-header]+div{flex:1}
 }
 #finance-modal-root :is(.finance-entry-drawer,.finance-transaction-details){
   --drawer-inset:24px;
   box-shadow:0 4px 24px #18352c14;
 }
 #finance-modal-root :is(.finance-entry-drawer,.finance-transaction-details) [data-modal-header]{
   margin:calc(-1 * var(--drawer-inset)) calc(-1 * var(--drawer-inset)) 0;
   padding:var(--drawer-inset);background:#F0F7E9;border-bottom:none;
 }
 #finance-modal-root :is(.finance-entry-drawer,.finance-transaction-details) [data-modal-header] p{color:#0B3D32CC}
 #finance-modal-root :is(.finance-entry-drawer,.finance-transaction-details) [data-modal-header] h2{color:#194B39}
 @media(max-width:760px){
   #finance-modal-root :is(.finance-entry-drawer,.finance-transaction-details){--drawer-inset:16px}
 }
 :is(.finance,#finance-modal-root) .finance-form-section{border:0;border-top:1px solid #E3EAE6!important;padding:22px 0 0!important;margin-top:8px}
 :is(.finance,#finance-modal-root) .finance-form-section:first-child{border:0!important;padding-top:0!important;margin-top:0}
 :is(.finance,#finance-modal-root) .finance-form-section h3{font-size:15px;font-weight:650;color:#18352C;margin:0}
 :is(.finance,#finance-modal-root) .finance-form-section legend{float:left;width:100%;font-size:15px;font-weight:650;color:#18352C;margin-bottom:6px;padding:0}
 :is(.finance,#finance-modal-root) .finance-form-section legend+*{clear:both}
 :is(.finance,#finance-modal-root) .finance-section-title{font-size:15px;font-weight:650;margin-top:12px;padding-top:20px;border-top:1px solid #E3EAE6}
 :is(.finance,#finance-modal-root) .finance-money-field{position:relative;display:block;font-weight:400}
 :is(.finance,#finance-modal-root) .finance-money-field>span{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:#788A80;font-size:12px;pointer-events:none}
 :is(.finance,#finance-modal-root) .finance-money-field>span::before{content:"R$"}
 :is(.finance,#finance-modal-root) .finance-money-field>input{padding-left:39px;font-variant-numeric:tabular-nums}
 :is(.finance,#finance-modal-root) .finance-person-search{display:grid;grid-template-columns:minmax(120px,1fr) minmax(0,2fr);gap:16px;align-items:end}
 :is(.finance,#finance-modal-root) .finance-person-query{display:grid;gap:8px;min-width:0}
 :is(.finance,#finance-modal-root) .finance-search-controls{display:flex;align-items:center;gap:8px}
 :is(.finance,#finance-modal-root) .finance-search-input{position:relative;flex:1;min-width:0}
 :is(.finance,#finance-modal-root) .finance-search-input input{padding-right:45px}
 :is(.finance,#finance-modal-root) .finance-search-input button{position:absolute;right:3px;top:3px;bottom:3px;width:36px;display:grid;place-items:center;border:0;border-radius:6px;background:#EDF5EF;color:#176348;cursor:pointer}
 :is(.finance,#finance-modal-root) .finance-search-input button:focus-visible{outline:2px solid #6B9F89;outline-offset:-2px}
 :is(.finance,#finance-modal-root) .finance-search-input button.finance-submit-search{display:none}
 :is(.finance,#finance-modal-root) .finance-icon-button{width:42px;min-width:42px;height:42px;min-height:42px!important;padding:0;flex-shrink:0}
 :is(.finance,#finance-modal-root) .finance-payment-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px}
 :is(.finance,#finance-modal-root) .finance-payment-tiles legend{grid-column:1/-1}
 :is(.finance,#finance-modal-root) .finance-payment-tile{position:relative;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:12px;min-height:98px;padding:16px;border:1px solid #DCE5DF;border-radius:12px;background:#FAFCFB;cursor:pointer;color:#52695E;transition:background .15s,border-color .15s}
 :is(.finance,#finance-modal-root) .finance-payment-tile input{position:absolute;opacity:0;width:1px;height:1px}
 :is(.finance,#finance-modal-root) .finance-payment-tile:has(input:checked){background:#EDF8EF;border-color:#70AF8C;color:#126442}
 :is(.finance,#finance-modal-root) .finance-payment-tile:has(input:focus-visible){outline:2px solid #6B9F89;outline-offset:2px}
 :is(.finance,#finance-modal-root) .finance-payment-check{position:absolute;right:12px;top:12px;opacity:0}
 :is(.finance,#finance-modal-root) .finance-payment-tile:has(input:checked) .finance-payment-check{opacity:1}
 .finance .finance-attendance-form{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:30px;align-items:start}
 .finance .finance-attendance-form>[role=status],.finance .finance-attendance-form>[role=alert],.finance .finance-attendance-form>.notice{grid-column:1/-1}
 .finance .finance-attendance-summary{position:sticky;top:128px;padding:22px;background:#F4F8F5;border:1px solid #E0EAE3;border-radius:14px}
 .finance .finance-attendance-summary>.row{display:grid;gap:10px}
 .finance .finance-attendance-summary button{width:100%}
 .finance .finance-cashbox-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:20px;align-items:stretch}
 .finance .finance-cashbox{display:flex;flex-direction:column;gap:18px;border-top:3px solid #D7E8DE}
 .finance .finance-bank-card{border-top-color:#87B6A0}
 .finance .finance-cashbox h2{overflow-wrap:anywhere;font-size:17px}
 .finance .finance-cashbox>.row:first-child{align-items:flex-start;flex-wrap:nowrap}
 .finance .finance-cashbox>.row:first-child>.row{flex:1;flex-wrap:nowrap;min-width:0;align-items:flex-start}
 .finance .finance-cashbox svg{flex-shrink:0;color:#26775A}
 .finance .finance-cashbox p{margin:0}
 .finance .finance-account-details{display:grid;gap:6px;font-size:13px;overflow-wrap:anywhere;min-height:46px}
 .finance .finance-cashbox-actions{margin-top:auto;padding-top:16px;border-top:1px solid #EDF2EF}
 :is(.finance,#finance-modal-root) .finance-secondary-link{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:fit-content;padding:9px 13px;border:1px solid #CFDCD3;border-radius:8px;background:#F8FBF9;color:#176348;font-size:13px;font-weight:500;text-decoration:none}
 :is(.finance,#finance-modal-root) .finance-secondary-link:hover{background:#EAF4EE}
 :is(.finance,#finance-modal-root) .finance-secondary-link:focus-visible{outline:2px solid #6B9F89;outline-offset:2px}
 .finance .finance-statement-meta{padding:20px 24px;border-left:3px solid #87B6A0}
 .finance .finance-statement-meta p{margin:5px 0 0}
 .finance .finance-statement-meta .muted{font-size:12px}
 .finance .finance-statement-period{font-size:14px;font-weight:500}
 .finance .finance-statement-meta .finance-statement-stale{background:#FFF6E6;color:#805D22;margin-top:16px}
 .finance .badge[data-tone=warning]{background:#FFF0CC;color:#794C0B}
 .finance .badge[data-tone=neutral]{background:#EDF0EF;color:#4E5E55}
 .finance .badge[data-tone=inactive]{background:#F9E9EB;color:#903B48}
 .finance .card.finance-statement-featured{background:var(--finance-featured-gradient);color:white}
 .finance .finance-statement-featured .muted{color:#F0F7F2}
 .finance .finance-statement-heading{display:flex;align-items:center;gap:12px}
 .finance .finance-statement-heading .finance-summary-icon{background:#E1EEE6;color:#236746;flex-shrink:0}
 .finance .finance-statement-featured .finance-summary-icon{background:#FFFFFF24;color:white}
 .finance .finance-statement-pastor{background:linear-gradient(120deg,#E5F2E7,#F6FAF4);color:#194B39}
 .finance .finance-rule-item legend{padding:5px 12px;background:#E4F1E9;color:#194B39;border-radius:8px;font-weight:700}
 .finance .finance-rule-remove{justify-self:end;width:fit-content}
 .finance .finance-category-filters,.finance .finance-deadline-controls{
   display:flex;align-items:flex-end;gap:16px;flex-wrap:wrap;
 }
 .finance .finance-category-filters>:is(label,.finance-picker-field),.finance .finance-deadline-controls>:is(label,.finance-picker-field){min-width:0;flex:1 1 180px}
 .finance .finance-category-filters .finance-search-input{display:block}
 @media screen {
   .finance .finance-category-results{block-size:clamp(15rem,52svh,32rem);overflow:auto}
 }
 @media screen and (min-width:761px){
   .finance .finance-category-results th{position:sticky;top:0;z-index:1}
 }
 .finance .finance-category-period{display:grid;gap:16px;grid-template-columns:repeat(3,minmax(0,1fr)) minmax(220px,1.6fr)}
 .finance .finance-category-options{container-type:inline-size}
 @container(max-width:700px){.finance .finance-category-period{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @container(max-width:380px){.finance .finance-category-period{grid-template-columns:minmax(0,1fr)}}
 .finance .finance-pwa-status{display:grid;gap:6px;padding:0 24px}
 .finance .finance-pwa-status:empty{display:none}
 .finance .finance-pwa-offline,.finance .finance-pwa-update{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:10px;font-size:13px}
 .finance .finance-pwa-offline{background:#FFF2E8;color:#814D1D}
 .finance .finance-pwa-update{background:#EDF7F0;color:#176348}
 .finance .finance-pwa-update button,.finance .finance-pwa-install button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:8px 12px;border:1px solid #A9CCBA;border-radius:8px;background:white;color:#176348;font:inherit;font-size:12px;font-weight:600;cursor:pointer}
 .finance .finance-pwa-update button:focus-visible,.finance .finance-pwa-install button:focus-visible{outline:2px solid #087F5B;outline-offset:2px}
 .finance .finance-pwa-install{display:none}
 .finance .finance-base-card{background:#F5F9F7}
 .finance .finance-excluded-card{background:#F8F9FC}
 .finance .finance-base-card .finance-summary-icon{background:#DFEEE8;color:#28634F}
 .finance .finance-excluded-card .finance-summary-icon{background:#E9EDF6;color:#526580}
 .finance .finance-summary-card .amount{margin-top:14px}
 .finance .finance-search-loading{position:absolute;right:14px;top:50%;transform:translateY(-50%);display:grid;place-items:center;color:#26775A}
 .finance .finance-filter-bar{align-items:end}
 .finance .finance-filter-bar button.finance-filter-toggle[aria-expanded=true]{background:#E5F4EC;color:#176348;border-color:#A9CCBA}
 .finance .finance-transaction-filter-grid{align-items:end;grid-template-columns:repeat(4,minmax(0,1fr))}
 .finance .finance-chart-direction{flex:0 0 min(100%, 10rem);max-width:100%}
 .finance .finance-transactions-list{container-type:inline-size}
 .finance .finance-list-results{min-block-size:clamp(10rem,22svh,14rem);min-width:0}
 .finance .finance-list-results[aria-busy=true]{overflow:clip}
 .finance .finance-transaction-results{position:relative}
 .finance .finance-transaction-results-content[inert]{visibility:hidden}
 .finance .finance-pagination-skeleton{
   position:absolute;inset:0;display:grid;grid-auto-rows:minmax(0,1fr);gap:10px;
 }
 @media(min-width:761px){
 .finance .finance-pagination-skeleton > div > *{display:none}
 .finance .finance-pagination-skeleton > div{
   display:grid;grid-template-columns:1fr;align-content:center;gap:6px;padding:0 16px;border:0;
   overflow:hidden;border-radius:10px;background:#f4f7f5;
 }
 .finance .finance-pagination-skeleton > div::before,
 .finance .finance-pagination-skeleton > div::after{
   content:"";height:8px;width:48%;border-radius:4px;background:#dce8e0;
 }
 .finance .finance-pagination-skeleton > div::after{width:30%}
 }
 @container (max-width:780px){
   .finance .finance-transaction-filter-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
 }
 @container (max-width:440px){
   .finance .finance-transaction-filter-grid{grid-template-columns:minmax(0,1fr)}
 }
 .finance .finance-filter-reset{justify-self:end;align-self:end}

 .finance .finance-search-input .finance-clear-search{background:transparent;color:#6D7F76}
 .finance .finance-search-input .finance-clear-search:hover{background:#F0F4F2}
 :is(.finance,#finance-modal-root) .thermal-print, :is(.finance,#finance-modal-root) .thermal-print-status button {
    min-height: 44px; height: auto; white-space: normal; max-width: 100%; overflow-wrap: anywhere;
 }
 :is(.finance,#finance-modal-root) .thermal-print-status {
    display: flex; align-items: center; flex-wrap: wrap; gap: 6px 12px; flex-basis: 100%;
    grid-column: 1 / -1; min-height: 0; order: 1;
 }
 :is(.finance,#finance-modal-root) .thermal-print-status small { line-height: 1.4; }
 .finance .finance-receipt-controls{align-items:end}
 .finance .finance-receipt-controls button{height:42px;min-height:42px;padding:8px 18px}
 .finance .finance-receipt-controls>.muted{align-self:center}
 :is(.finance,#finance-modal-root) .finance-entry-review{gap:12px}
 #finance-modal-root .finance-entry-drawer .finance-entry-review{background:#F4F8F5;border:1px solid #E0EAE3;border-radius:14px;padding:16px}
 #finance-modal-root .finance-unsaved-actions{display:contents}
 :is(.finance,#finance-modal-root) .finance-entry-review h3{font-size:15px;font-weight:650;margin:0}
 :is(.finance,#finance-modal-root) .finance-entry-review dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:0}
 :is(.finance,#finance-modal-root) .finance-entry-review dl>div{min-width:0}
 :is(.finance,#finance-modal-root) .finance-entry-review dt{font-size:11px;color:#6D7F76}
 :is(.finance,#finance-modal-root) .finance-entry-review dd{margin:3px 0 0;font-size:13px;font-weight:550;overflow-wrap:anywhere}
 :is(.finance,#finance-modal-root) .finance-entry-review-items{display:grid;gap:7px;padding:12px 0;border-top:1px solid #DCE7DF}
 :is(.finance,#finance-modal-root) .finance-entry-review-items .row{gap:8px;font-size:13px}
 :is(.finance,#finance-modal-root) .finance-entry-review-items .row>*{min-width:0;overflow-wrap:anywhere}
 :is(.finance,#finance-modal-root) .finance-entry-review-item-label{display:grid;gap:2px}
 :is(.finance,#finance-modal-root) .finance-entry-review-total{padding-top:12px;border-top:1px solid #DCE7DF;font-size:14px}
 :is(.finance,#finance-modal-root) .finance-entry-review-total strong{color:#087F5B;font-size:22px;font-variant-numeric:tabular-nums}
 :is(.finance,#finance-modal-root) .finance-entry-actions{display:flex;gap:10px;flex-wrap:wrap}
 :is(.finance,#finance-modal-root) .finance-entry-primary-action,:is(.finance,#finance-modal-root) .finance-entry-secondary-actions{display:flex;gap:10px;flex-wrap:wrap}
 :is(.finance,#finance-modal-root) .finance-entry-primary-total{display:none}
 #finance-modal-root .finance-transaction-history{border:1px solid #E3EAE6;border-radius:14px;overflow:hidden}
 #finance-modal-root .finance-transaction-history>summary{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-height:48px;padding:14px 16px;cursor:pointer;font-size:14px;font-weight:600;list-style:none}
 #finance-modal-root .finance-transaction-history>summary::-webkit-details-marker{display:none}
 #finance-modal-root .finance-transaction-history>summary::after{content:"+";margin-left:auto;font-size:18px;color:#52695E}
 #finance-modal-root .finance-transaction-history[open]>summary::after{content:"−"}
 #finance-modal-root .finance-transaction-history>summary:focus-visible{outline:2px solid #6B9F89;outline-offset:-3px}
 #finance-modal-root .finance-transaction-history>.stack{padding:0 16px 16px}
  :is(.finance,#finance-modal-root) .finance-transaction-period{display:grid;gap:8px;min-width:0}
  .finance .finance-period-label{font-size:10px;letter-spacing:.6px;font-weight:600;text-transform:uppercase;color:#52695E}
  .finance .finance-period-trigger{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:var(--finance-field-height);width:100%;min-width:0;border:1px solid #CFDCD3;border-radius:8px;padding:8px 10px;background:white;color:#18352C;font:inherit;font-size:12px;text-align:left;cursor:pointer}
  .finance .finance-period-trigger span{min-width:0;overflow-wrap:anywhere;line-height:1.35}
  .finance .finance-period-trigger svg{flex-shrink:0}
  .finance .finance-period-trigger:focus-visible{outline:2px solid #6B9F89;outline-offset:2px}
 #finance-modal-root .finance-period-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 #finance-modal-root .finance-period-options button{min-height:44px;padding:10px 8px;border:1px solid #CFDCD3;border-radius:10px;background:white;color:#52695E;font:inherit;font-size:13px;cursor:pointer}
 #finance-modal-root .finance-period-options button[aria-pressed=true]{background:#E5F4EC;color:#087F5B;border-color:#6B9F89}
 #finance-modal-root .finance-period-options button:focus-visible{outline:2px solid #087F5B;outline-offset:2px}
 #finance-modal-root .finance-period-dates{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
 @media(max-width:400px){#finance-modal-root .finance-period-dates{grid-template-columns:minmax(0,1fr)}}
 #finance-modal-root .finance-period-dialog button{min-height:44px}
 #finance-modal-root .finance-period-dialog .notice{font-size:13px;overflow-wrap:anywhere}
 @media(max-width:480px){.finance .finance-receipt-controls>*{width:100%}}
 .finance .finance-row-income,.finance .finance-row-expense{background:white}
 .finance .finance-row-income>td:first-child{box-shadow:inset 3px 0 #5A9D7C}
 .finance .finance-row-expense>td:first-child{box-shadow:inset 3px 0 #C77A7E}
 .finance .finance-row-income:hover,.finance .finance-row-expense:hover{background:#FAFCFB}
 .finance .finance-unconfirmed-amount{color:#64746B}
 .finance .finance-transaction-payment{display:grid;gap:3px;min-width:0;overflow-wrap:anywhere}
 .finance .finance-payment-badge{
   display:inline-flex;align-items:center;justify-self:start;gap:5px;max-width:100%;
   padding:3px 8px;border-radius:999px;background:#F0F2F3;color:#47525A;font-size:12px;line-height:1.4;
 }
 .finance .finance-payment-badge[data-method=CASH]{background:#F8F0DB;color:#70521D}
 .finance .finance-payment-badge[data-method=PIX]{background:#DEF4EE;color:#175F53}
 .finance .finance-payment-badge[data-method=CREDIT_CARD]{background:#F0EAF9;color:#65418B}
 .finance .finance-payment-badge[data-method=DEBIT_CARD]{background:#E7F0FC;color:#315A89}
 .finance .finance-payment-badge[data-method=BANK_TRANSFER]{background:#E7EDF6;color:#405570}
 .finance .finance-payment-badge[data-method=BANK_SLIP]{background:#FAEBE3;color:#83482B}
 .finance .finance-payment-badge[data-method=CHECK]{background:#EDF2E4;color:#4C6034}
 .finance .finance-payment-badge svg{flex-shrink:0}
 .finance .finance-transfers{padding:16px 22px}
 .finance .finance-transfers summary{display:flex;align-items:center;gap:10px;cursor:pointer;font-size:14px;color:#52695E}
 .finance .finance-transfers summary::after{content:"+";margin-left:auto}.finance .finance-transfers[open] summary::after{content:"−"}
 #finance-modal-root .table-scroll{overflow-x:auto}#finance-modal-root table{width:100%;border-collapse:collapse;font-size:13px;text-align:left}#finance-modal-root th,#finance-modal-root td{padding:12px 8px;border-bottom:1px solid #E3EAE6}
 .finance .finance-summary-card{position:relative;overflow:hidden}
 .finance .finance-summary-icon{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:#FFFFFF12}
 .finance .finance-income-card{background:linear-gradient(140deg,#FFFFFF,#F3FAF5);border-color:#D7E9DE}
 .finance .finance-income-card .finance-summary-icon{background:#E3F3E8}
 .finance .finance-expense-card{background:linear-gradient(140deg,#FFFFFF,#FFF4F4);border-color:#EEDADB}
 .finance .finance-expense-card .finance-summary-icon{background:#FBE4E6}
 .finance .finance-expense-card .amount{color:#AD3E46}
 :is(.finance,#finance-modal-root) .finance-expense-action{color:#AD3E46;border-color:#E7C4C8;background:#FFF7F7}
 :is(.finance,#finance-modal-root) .finance-expense-badge{color:#AD3E46;background:#FCECEE}
 .finance .finance-progress{position:fixed;z-index:100;bottom:24px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:12px 18px;border:1px solid #CFE3D6;border-radius:30px;background:#FFFFFFF5;color:#176348;box-shadow:0 6px 30px #18352C20;pointer-events:none}
 .finance-spinner{width:16px;height:16px;display:inline-block;border:2px solid #CEE3D6;border-top-color:#087F5B;border-radius:50%;animation:finance-spin .7s linear infinite}
 .finance-spin{animation:finance-spin .7s linear infinite}
 .finance-skeleton-block{animation:finance-pulse 1.4s ease-in-out infinite}
 @keyframes finance-spin{to{transform:rotate(360deg)}}
 @keyframes finance-pulse{50%{opacity:.42}}
 @media(min-width:761px){:is(.finance,#finance-modal-root) .finance-attendance-summary .finance-entry-actions{display:grid;grid-template-columns:minmax(0,1fr)}}
 @media(max-width:1100px){.finance .finance-attendance-form{grid-template-columns:minmax(0,1fr)}.finance .finance-attendance-summary{position:static}.finance .finance-attendance-summary>.row{display:flex}}
 @media(max-width:480px){:is(.finance,#finance-modal-root) .finance-person-search{grid-template-columns:1fr}.finance .finance-attendance-summary>.row{display:grid}}
 @media(max-width:760px){
  :is(.finance,#finance-modal-root) .finance-desktop-only{display:none}
  :is(.finance,#finance-modal-root) .finance-mobile-only{display:inline-flex}
  .finance .finance-progress{white-space:nowrap;max-width:calc(100vw - 32px)}
  .finance .finance-progress .finance-spinner{flex-shrink:0}
  #finance-modal-root .finance-unsaved-modal{padding:16px;border-radius:16px}
  #finance-modal-root .finance-unsaved-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;width:100%;min-width:0}
  #finance-modal-root .finance-unsaved-actions button{flex-direction:column;gap:8px;min-width:0;min-height:80px;padding:12px 4px;font-size:13px;line-height:1.3;white-space:normal;border-radius:12px}
  #finance-modal-root .finance-unsaved-actions button.finance-discard-action{background:#FFF2F3;border-color:#F0D4D9;color:#B83D4C}
  #finance-modal-root .finance-unsaved-actions button.finance-discard-action:hover:not(:disabled){background:#FBE6E9}
  :is(.finance,#finance-modal-root) .finance-button-content{align-items:center;justify-content:center;gap:8px}
  .finance .finance-mobile-page-heading,.finance .finance-search-label{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .finance .finance-mobile-page-heading p{display:none}
  .finance .finance-mobile-page-heading>div{min-width:0}
  .finance .finance-transactions-heading{display:block}
  .finance .finance-transaction-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;width:100%}
  .finance .finance-transaction-actions button{display:flex;flex-direction:column;gap:8px;min-width:0;min-height:80px;padding:12px 6px;border-radius:14px;border:1px solid #DCE7DF;background:#EDF2F0;color:#52695E;font-size:13px;box-shadow:none}
  .finance .finance-transaction-actions button svg{width:22px;height:22px;flex-shrink:0}
  .finance .finance-transaction-actions .finance-income-action{order:0;background:#E5F4EC;border-color:#D3EADD;color:#087F5B}
  .finance .finance-transaction-actions .finance-expense-action{order:1;background:#FCECEE;border-color:#F1D8DC;color:#AD3E46}
  .finance .finance-transaction-actions .finance-transfer-action{order:2}
  .finance .finance-transactions-list{padding:16px;gap:16px}
  .finance .finance-filter-bar{display:grid;grid-template-columns:minmax(0,1fr) 44px;align-items:center;gap:8px}
  .finance .finance-filter-bar>label{grid-column:auto;min-width:0!important;gap:0}
  :is(.finance,#finance-modal-root) .finance-filter-bar input{padding-right:80px;font-size:13px}
  :is(.finance,#finance-modal-root) .finance-filter-bar input:placeholder-shown{padding-right:44px}
  :is(.finance,#finance-modal-root) .finance-search-input button.finance-submit-search{display:grid;width:38px;min-height:38px;right:3px;top:3px;bottom:3px}
  :is(.finance,#finance-modal-root) .finance-filter-bar .finance-clear-search,:is(.finance,#finance-modal-root) .finance-filter-bar .finance-clear-search:hover{right:41px;width:36px;min-height:38px;background:transparent}
  :is(.finance,#finance-modal-root) .finance-filter-bar .finance-search-loading{right:51px}
  #finance-modal-root .finance-period-dialog .finance-period-apply{width:100%}
  .finance .finance-mobile-transaction-card{position:relative}
  .finance .finance-filter-toggle .finance-active-filter-count{position:absolute;right:1px;top:-6px;box-sizing:border-box;min-width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;padding:0 4px;font-size:11px;line-height:1;letter-spacing:0;font-variant-numeric:tabular-nums;border-radius:999px;background:#0B3D32;color:white}
  .finance .finance-transactions-list{gap:12px}
  .finance .finance-transactions-list > form{gap:0}
  .finance .finance-pagination{display:grid;grid-template-columns:44px auto 44px;justify-content:center;gap:8px;align-items:center}
  .finance .finance-pagination>.muted{grid-column:2;grid-row:1;font-size:12px;text-align:center}
  .finance .finance-pagination-buttons{display:contents}
  .finance .finance-pagination-buttons button{grid-row:1;width:44px;height:44px;min-height:44px;padding:0}
  .finance .finance-pagination-buttons button:first-child{grid-column:1}
  .finance .finance-pagination-buttons button:last-child{grid-column:3}
  #finance-modal-root .finance-transaction-details{inset:0;width:100%;max-width:100%;border-radius:0;padding:16px 16px calc(16px + env(safe-area-inset-bottom))}
  #finance-modal-root .finance-transaction-details [data-modal-header]{
    position:relative;z-index:1;display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;gap:4px;
    padding:8px 12px;background:white;border-bottom:1px solid #e2eae5
  }
  #finance-modal-root .finance-transaction-details [data-modal-header]>div:first-child{grid-column:2;grid-row:1;text-align:center}
  #finance-modal-root .finance-transaction-details [data-modal-header] h2{font-size:16px;line-height:1.3}
  #finance-modal-root .finance-transaction-details [data-modal-header]>button{grid-column:1;grid-row:1;margin:0;width:44px;height:44px}
  #finance-modal-root .finance-detail-actions,#finance-modal-root .finance-cancellation-actions{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:10px;min-width:0;width:100%}
  #finance-modal-root .finance-detail-actions button,#finance-modal-root .finance-cancellation-actions button{min-width:0;min-height:48px;padding:10px 8px;font-size:14px;gap:8px;white-space:nowrap}
  #finance-modal-root .finance-transfer-submit{width:100%;min-width:0;min-height:48px}
  #finance-modal-root .finance-entry-drawer .finance-entry-secondary-actions button{display:grid;grid-template-columns:50px minmax(0,1fr);gap:12px;text-align:left;justify-content:stretch;min-width:0;white-space:normal}
  #finance-modal-root .finance-entry-drawer .finance-entry-secondary-actions .finance-action-icon{display:flex;align-items:center;justify-content:flex-start;border-right:1px solid currentColor;min-height:22px}
  #finance-modal-root .finance-entry-drawer .finance-entry-secondary-actions .finance-action-label{line-height:1.4;min-width:0}
  .finance .finance-pwa-status{padding:0 16px}
  .finance .finance-pwa-install{display:grid;gap:8px}
  .finance .finance-pwa-install>button{justify-content:flex-start;min-height:48px;padding:10px 12px;border:0;background:transparent;color:#18352C;font-size:14px;font-weight:400}
  .finance .finance-pwa-install-help{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border-radius:10px;background:#EDF7F0;color:#176348;font-size:12px;line-height:1.5}
  .finance .finance-pwa-install-help>span{flex:1}
  .finance .finance-pwa-install-help button{min-width:44px;min-height:44px}
  .finance .finance-secondary-heading{align-items:stretch;gap:14px}
  .finance .finance-secondary-heading>*:not(.finance-mobile-page-heading){width:100%}
  .finance .finance-secondary-heading-actions{display:grid;grid-template-columns:1fr;gap:8px}
  .finance .finance-secondary-heading-actions button,.finance .finance-secondary-heading>button{width:100%;min-height:44px}
  .finance .finance-statement-actions{grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:10px}
  .finance .finance-statement-actions button{display:flex;flex-direction:column;gap:8px;min-width:0;min-height:80px;padding:12px 6px;border-radius:14px;border:1px solid #DCE7DF;background:#EDF2F0;color:#52695E;font-size:13px;box-shadow:none}
  .finance .finance-statement-actions button svg{width:22px;height:22px;flex-shrink:0}
  .finance .finance-statement-actions .finance-statement-generate{background:#E5F4EC;border-color:#D3EADD;color:#087F5B}
  .finance .finance-statement-actions button[aria-busy=true]>svg{display:none}
  .finance .finance-settings-tabs{flex-wrap:nowrap;overflow-x:auto;max-width:100%;padding-bottom:5px;scrollbar-width:thin}
  .finance .finance-settings-tabs button{flex:none;min-height:44px;white-space:nowrap}
  :is(.finance,#finance-modal-root) .finance-mobile-card-table,:is(.finance,#finance-modal-root) .finance-mobile-card-table tbody,:is(.finance,#finance-modal-root) .finance-mobile-card-table tr,:is(.finance,#finance-modal-root) .finance-mobile-card-table td{display:block;width:100%}
  :is(.finance,#finance-modal-root) .finance-mobile-card-table thead{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  :is(.finance,#finance-modal-root) .finance-mobile-card-table tbody{display:grid;gap:10px}
  :is(.finance,#finance-modal-root) .finance-mobile-card-table tr{padding:10px 14px;border:1px solid #E3EAE6;border-radius:12px;background:#fff}
  :is(.finance,#finance-modal-root) .finance-mobile-card-table td{display:block;padding:7px 0;border:0;min-width:0;overflow-wrap:anywhere}
  :is(.finance,#finance-modal-root) .finance-mobile-card-table td::before{content:attr(data-label);display:block;margin-bottom:2px;color:#6D7F76;font-size:11px;font-weight:500}
  :is(.finance,#finance-modal-root) .finance-mobile-card-table td.money{text-align:left;white-space:normal}
  :is(.finance,#finance-modal-root) .finance-mobile-card-table td button{min-width:44px;min-height:44px}
  .finance .finance-cashbox-grid{gap:12px}
  .finance .finance-cashbox{padding:18px;gap:14px}
  .finance .finance-cashbox-actions{display:grid;grid-template-columns:1fr;gap:8px}
  .finance .finance-cashbox-actions button{width:100%;min-height:44px}
  .finance .finance-statement-meta{padding:18px}
  .finance .finance-statement-meta .badge{margin-top:8px}
  #finance-modal-root .finance-secondary-drawer{position:fixed;inset:0;width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;border-radius:0}
  #finance-modal-root .finance-secondary-drawer button[aria-label="Fechar modal"]{min-width:44px;min-height:44px}
  #finance-modal-root .finance-secondary-drawer .finance-mobile-full-action{width:100%;min-width:0;min-height:48px;gap:8px}
  :is(.finance,#finance-modal-root) .finance-entry-review dl{grid-template-columns:1fr}
  :is(.finance,#finance-modal-root) .finance-entry-summary{position:static;min-width:0}
  :is(.finance,#finance-modal-root) .finance-entry-secondary-actions{display:grid;grid-template-columns:1fr;gap:8px;width:100%}
  :is(.finance,#finance-modal-root) .finance-entry-secondary-actions button{min-height:44px}
  :is(.finance,#finance-modal-root) .finance-entry-primary-action{position:fixed;left:0;right:0;bottom:calc(66px + env(safe-area-inset-bottom));z-index:100;display:grid;grid-template-columns:minmax(0,1fr) minmax(108px,.8fr);align-items:center;gap:16px;padding:12px max(16px,env(safe-area-inset-right)) 12px max(16px,env(safe-area-inset-left));border-top:1px solid #DCE7DF;background:#FFF;box-shadow:0 -5px 20px #0B3D3210}
  :is(.finance,#finance-modal-root) .finance-entry-primary-total{display:grid;gap:2px;font-size:11px;color:#6D7F76;min-width:0}
  :is(.finance,#finance-modal-root) .finance-entry-primary-total strong{font-size:16px;color:#087F5B;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
  :is(.finance,#finance-modal-root) .finance-entry-primary-action button{min-height:48px;width:100%;min-width:0;padding:10px 12px;font-size:14px;white-space:nowrap;gap:8px}
  .finance .finance-attendance-form{padding-bottom:82px}
  #finance-modal-root .finance-entry-drawer{inset:0;width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;border-radius:0;padding:16px}
  #finance-modal-root .finance-entry-drawer form{padding-bottom:calc(96px + env(safe-area-inset-bottom))}
  #finance-modal-root .finance-entry-drawer button[aria-label="Fechar modal"]{min-width:44px;min-height:44px}
  #finance-modal-root .finance-entry-primary-action{bottom:0;z-index:1001;padding-bottom:calc(16px + env(safe-area-inset-bottom))}
  :is(.finance,#finance-modal-root) :is(input,select,textarea):focus{scroll-margin-block:80px 170px}
 }
 ${entryStepStyles}
 ${desktopEntryStyles}
 @media(prefers-reduced-motion:reduce){.finance *,#finance-modal-root *{animation:none!important;transition:none!important}}
 @media print{.finance-sidebar,.finance-topbar,.finance .no-print{display:none!important}.finance-main{margin:0!important;padding:0!important}.finance .card{box-shadow:none;break-inside:avoid;background:white!important;color:black!important}.finance .muted,.finance .eyebrow{color:#333!important}.finance .table-scroll{overflow:visible}.finance table{font-size:10px}.finance th,.finance td{padding:8px 5px}.finance{background:white!important;min-height:0!important}}
`;
export const Workspace = styled.div`
  min-height: 100dvh;
  background: #f5f7f6;
  .finance-sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    width: 230px;
    background: var(--finance-featured-gradient);
    color: #fff;
    padding: 32px 18px;
    display: flex;
    flex-direction: column;
    z-index: 20;
  }
  .finance-logo {
    display: flex;
    gap: 10px;
    align-items: center;
    font-size: 23px;
    font-weight: 600;
    letter-spacing: -1px;
    padding: 0 14px 35px;
  }
  .finance-sidebar > .eyebrow,
  .finance-logo small {
    color: #d7ebe1;
  }
  .finance-logo small {
    font-size: 9px;
    letter-spacing: 1px;
  }
  .finance-logo b {
    font-weight: 600;
  }
  .finance-symbol {
    flex: none;
    width: 20px;
    height: 20px;
    background: url("/identidade/v1-1/financeiro/simbolo/financeiro-branco.svg") center / contain no-repeat;
  }
  .finance-logo .finance-symbol {
    width: 35px;
    height: 38px;
    border-radius: 11px;
    background-color: #0b3d32;
  }
  .finance-sidebar nav {
    display: grid;
    gap: 7px;
  }
  .finance-sidebar nav a {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 13px 15px;
    border-radius: 10px;
    color: #f0faf4;
    font-size: 13px;
    text-decoration: none;
    transition: background 0.18s;
  }
  .finance-sidebar nav a:hover, .finance-bottom a:hover {
    background: #ffffff14;
    color: white;
  }
  .finance-sidebar nav a[aria-current="page"] {
    background: #08382dcc;
    color: white;
    box-shadow: inset 3px 0 #b6e875;
    font-weight: 600;
  }
  .finance-sidebar nav a[aria-current="page"] svg {
    color: #b6e875;
  }
  .finance-sidebar a:focus-visible {
    outline: 2px solid #e0ffa8;
    outline-offset: 2px;
  }
  .finance-bottom {
    margin-top: auto;
    padding: 20px 14px 0;
  }
  .finance-bottom .notice {
    padding-left: 12px;
    gap: 9px;
    background: #07382e70;
    color: #f0faf4;
  }
  .finance-bottom a {
    border-radius: 8px;
    padding: 8px;
    font-size: 12px;
    color: #fff;
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .finance-topbar {
    position: sticky;
    top: 0;
    z-index: 15;
    margin-left: 230px;
    background: #fff;
    border-bottom: 1px solid #e3eae6;
    padding: 18px 36px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }
  .finance-main {
    margin-left: 230px;
    padding: 30px 36px 48px;
    max-width: 1800px;
  }
  .finance-context {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .finance-context > :is(.finance-transaction-period, .finance-picker-field:last-child) {
    width: 11.75rem;
    min-width: 0;
  }
  .finance-topbar .finance-period-trigger {
    padding-inline-end: 15px;
  }
  .finance-topbar .finance-period-trigger svg {
    color: var(--picker-icon, #197053);
  }
  .finance-context:has(> .finance-congregation-field) {
    min-width: 0;
  }
  .finance-congregation-field {
    width: clamp(240px, 28vw, 384px);
  }
  .finance-context label {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.7px;
  }
  .finance-topbar .finance-context select,
  .finance-topbar .finance-context input {
    font-size: 12px;
    padding: 7px 10px;
    letter-spacing: 0;
    text-transform: none;
  }
  .finance-topbar .finance-context .finance-picker-field :is(select, input[placeholder]) {
    padding-inline-end: 44px;
  }
  .finance-user {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: #edf5ef;
    display: grid;
    place-items: center;
    color: #087f5b;
    font-size: 12px;
    font-weight: 600;
  }
  @media (max-width: 1100px) {
    .finance-sidebar {
      width: 200px;
      padding: 24px 12px;
    }
    .finance-logo {
      padding-right: 4px;
    }
    .finance-bottom .notice {
      padding-left: 10px;
      gap: 6px;
    }
    .finance-topbar,
    .finance-main {
      margin-left: 200px;
      padding: 24px;
    }
  }
  @media (max-width: 760px) {
    .finance-sidebar {
      position: static;
      width: auto;
      padding: 15px;
      border-right: 0;
      border-bottom: 1px solid #e3eae6;
    }
    .finance-logo {
      padding: 0 0 12px;
      font-size: 20px;
    }
    .finance-sidebar nav {
      display: flex;
      overflow-x: auto;
      gap: 6px;
    }
    .finance-sidebar nav a {
      white-space: nowrap;
      padding: 10px;
      font-size: 12px;
    }
    .finance-sidebar nav svg {
      width: 16px;
    }
    .finance-sidebar .eyebrow,
    .finance-bottom {
      display: none;
    }
    .finance-topbar,
    .finance-main {
      margin-left: 0;
      padding: 18px;
    }
    .finance-context {
      gap: 8px;
    }
    .finance-context select {
      max-width: 180px;
    }
    .finance-topbar .finance-user {
      display: none;
    }
    .finance-context {
      min-width: 0;
      flex: 1;
    }
    .finance-context label {
      min-width: 0;
    }
    .finance-topbar .identity {
      display: none;
    }
    .finance h1 {
      font-size: 24px;
    }
  }

  .finance-menu-toggle {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    border: 1px solid #dce5df;
    border-radius: 9px;
    background: #fff;
    color: #52695e;
    cursor: pointer;
  }
  .finance-menu-toggle:focus-visible {
    outline: 2px solid #6b9f89;
    outline-offset: 2px;
  }
  .finance-desktop-toggle {
    position: absolute;
    left: 0;
    top: 50%;
    transform: translateY(-50%);
    width: 28px;
    height: 36px;
    border: 0;
    border-radius: 0 6px 6px 0;
    background: transparent;
    color: #80958a;
  }
  .finance-desktop-toggle:hover {
    background: #edf4ef;
    color: #285c47;
  }
  .finance-mobile-toggle {
    display: none;
  }
  .finance-topbar > .row:last-child {
    margin-left: auto;
  }
  .finance-mobile-navigation,
  .finance-summary-label-mobile,
  .finance-summary-value-mobile,
  .finance-overview-recent-mobile,
  .row.finance-mobile-filter-reset,
  .finance-mobile-nature,
  .finance-mobile-transaction-cards,
  .finance-mobile-transfers {
    display: none;
  }
  .finance-single-unit {
    display: flex;
    align-items: center;
    min-height: 36px;
    color: #18352c;
    font-size: 13px;
    font-weight: 500;
    letter-spacing: 0;
    text-transform: none;
  }
  @media (min-width: 761px) {
    &[data-collapsed="true"] .finance-sidebar {
      width: 76px;
      padding: 28px 10px;
    }
    &[data-collapsed="true"] .finance-main,
    &[data-collapsed="true"] .finance-topbar {
      margin-left: 76px;
    }
    &[data-collapsed="true"] .finance-nav-label,
    &[data-collapsed="true"] .finance-sidebar > .eyebrow,
    &[data-collapsed="true"] .finance-bottom .notice {
      display: none;
    }
    &[data-collapsed="true"] .finance-logo {
      padding: 0 0 30px;
      justify-content: center;
    }
    &[data-collapsed="true"] .finance-sidebar nav a {
      justify-content: center;
      padding: 14px 10px;
    }
    &[data-collapsed="true"] .finance-bottom {
      padding: 20px 0 0;
    }
    &[data-collapsed="true"] .finance-bottom a {
      justify-content: center;
      min-height: 42px;
    }
  }
  @media (max-width: 760px) {
    .row.finance-mobile-filter-reset {
      display: flex;
    }
    .finance-mobile-nature {
      display: grid;
      margin-block: 12px 8px;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 4px;
      border-bottom: 1px solid #dce8e0;
    }
    .finance-mobile-nature button {
      position: relative;
      min-height: 44px;
      padding: 0 4px;
      border: 0;
      background: transparent;
      color: #60736a;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    .finance-mobile-nature button[aria-pressed="true"] {
      color: #087f5b;
      font-weight: 600;
    }
    .finance-mobile-nature button[aria-pressed="true"]::after {
      content: "";
      position: absolute;
      inset: auto 0 -1px;
      width: 26px;
      height: 3px;
      margin-inline: auto;
      border-radius: 2px;
      background: currentColor;
    }
    .finance-filter-bar .finance-mobile-only.finance-filter-toggle {
      position: relative;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: var(--finance-field-height);
      padding: 0;
      border: 1px solid #dce8e0;
      border-radius: 8px;
      background: #fff;
      color: #52695e;
      cursor: pointer;
    }
    .finance-mobile-nature button:focus-visible,
    .finance-filter-bar .finance-filter-toggle:focus-visible {
      outline: 2px solid #087f5b;
      outline-offset: 2px;
    }
    .finance-advanced-direction,
    .finance-desktop-transactions {
      display: none;
    }
    .finance-mobile-transaction-cards {
      display: grid;
      gap: 10px;
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .finance-mobile-transaction-card {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      column-gap: clamp(8px, 2.4vw, 12px);
      width: 100%;
      min-height: 72px;
      padding: 20px;
      border: 1px solid #dfe9e2;
      border-radius: 13px;
      background: #fff;
      color: #18352c;
      font: inherit;
      font-size: 13px;
      text-align: left;
    }
    button.finance-mobile-transaction-card {
      cursor: pointer;
    }
    .finance-mobile-transaction-card:focus-visible {
      outline: 2px solid #087f5b;
      outline-offset: 2px;
    }
    .finance-transaction-direction {
      display: grid;
      place-items: center;
      width: clamp(32px, 9vw, 40px);
      aspect-ratio: 1;
      border-radius: 8px;
      background: #e2f5ec;
      color: #087f5b;
    }
    .finance-transaction-direction[data-direction="EXPENSE"] {
      background: #fcebed;
      color: #b5474d;
    }
    .finance-mobile-transaction-main,
    .finance-mobile-transaction-side {
      display: grid;
      min-width: 0;
      gap: 4px;
      font-size: 14px;
      line-height: 1.3;
    }
    .finance-mobile-transaction-main > * {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .finance-mobile-transaction-main > span,
    .finance-mobile-transaction-side > time {
      color: #60736a;
      font-size: 12px;
      font-weight: 400;
    }
    .finance-mobile-transaction-side {
      justify-items: end;
      text-align: right;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .finance-desktop-transfers {
      display: none;
    }
    .finance-mobile-transfers {
      display: grid;
      gap: 10px;
    }
    .finance-mobile-transfer-card {
      display: grid;
      gap: 6px;
      padding: 14px;
      border: 1px solid #dfe9e2;
      border-radius: 12px;
      background: #fff;
      font-size: 13px;
      overflow-wrap: anywhere;
    }
    .finance-mobile-transfer-card p {
      margin: 0;
    }
    .finance-mobile-transfer-card > .row:last-child {
      justify-content: flex-end;
    }
    .finance-mobile-transfer-card button {
      min-width: 44px;
      min-height: 44px;
    }
    .finance-overview-heading {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    .finance-overview-heading p,
    .finance-overview .finance-overview-breakdown,
    .finance-overview .finance-daily-chart,
    .finance-summary-label-desktop,
    .finance-summary-value-desktop,
    .finance-overview-summaries
      .finance-summary-card:not(:first-child)
      .finance-summary-caption {
      display: none;
    }
    .finance-summary-label-mobile,
    .finance-summary-value-mobile {
      display: inline;
    }
    .finance-overview .finance-overview-summaries {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .finance-overview-summaries .finance-summary-card {
      padding: 14px;
      gap: 10px;
      align-content: start;
      min-width: 0;
    }
    .finance-overview-summaries .finance-summary-card > .row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 6px;
    }
    .finance-overview-summaries .finance-summary-icon {
      width: 32px;
      height: 32px;
      border-radius: 10px;
    }
    .finance-overview-summaries .finance-summary-icon svg {
      width: 18px;
      height: 18px;
    }
    .finance-overview-summaries .finance-summary-label {
      font-size: 13px !important;
      font-weight: 600;
      opacity: 1 !important;
    }
    .finance-overview-summaries .finance-summary-card .amount {
      margin-top: 0;
      line-height: 1.2;
      overflow-wrap: anywhere;
    }
    .finance-overview-summaries .finance-summary-card:first-child {
      grid-column: 1 / -1;
      padding: 18px;
      gap: 8px;
    }
    .finance-overview .finance-summary-card:first-child {
      padding-block: 32px;
    }
    .finance-overview-summaries
      .finance-summary-card:first-child
      .finance-summary-label {
      font-size: 14px !important;
      font-weight: 700;
      letter-spacing: 0.5px;
    }
    .finance-overview-summaries .finance-summary-card:first-child .amount {
      font-size: 30px;
    }
    .finance-overview-summaries
      .finance-summary-card:not(:first-child)
      .amount {
      font-size: clamp(18px, 5vw, 24px);
    }
    .finance-overview-recent-mobile {
      display: grid;
      padding-inline: 16px;
    }
    .finance-overview .finance-overview-recent-desktop {
      display: none;
    }
    .finance-desktop-toggle {
      display: none;
    }
    .finance-sidebar {
      display: none;
    }
    .finance-topbar {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      justify-content: stretch;
      gap: 8px;
      padding: 14px 16px 12px;
    }
    .finance-context {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 11.75rem;
      gap: 12px;
      width: 100%;
    }
    .finance-context > :is(.finance-transaction-period, .finance-picker-field:last-child) {
      width: 100%;
    }
    .finance-topbar .finance-period-trigger {
      box-sizing: border-box;
      height: var(--finance-field-height);
      white-space: nowrap;
      appearance: none;
    }
    .finance-topbar .finance-period-trigger:not([data-range]) {
      font-size: 16px;
    }
    .finance-topbar .finance-period-trigger[data-range] {
      padding-inline-end: 8px;
    }
    @media (max-width: 374px) {
      .finance-context {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .finance-congregation-field {
      width: 100%;
    }
    .finance-context label {
      min-width: 0;
    }
    .finance-topbar .finance-context select,
    .finance-topbar .finance-context input {
      box-sizing: border-box;
      height: var(--finance-field-height);
      font-size: 16px;
      min-width: 0;
      width: 100%;
      max-width: 100%;
    }
    .finance-topbar .finance-context .finance-congregation-field select {
      font-size: 14px;
    }
    .finance-single-unit {
      min-height: 44px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .finance-topbar > .row:last-child {
      display: none;
    }
    .finance-main {
      padding: 18px 16px calc(106px + env(safe-area-inset-bottom));
    }
    .finance-main:has(.finance-overview) {
      padding-top: 8px;
    }
    .finance-mobile-navigation {
      display: block;
      position: fixed;
      inset: auto 0 0;
      z-index: 30;
      padding: 8px 8px calc(9px + env(safe-area-inset-bottom));
      background: #fff;
      border-top: 1px solid #dce8e0;
      box-shadow: 0 -4px 20px #0b3d320c;
    }
    .finance-mobile-navigation-row {
      display: flex;
      gap: clamp(6px, 2vw, 12px);
      max-width: 560px;
      margin: auto;
    }
    .finance-mobile-navigation-row > a,
    .finance-mobile-navigation-row > button {
      flex: 1;
      min-width: 0;
      min-height: 52px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 5px 2px;
      border: 0;
      border-radius: 10px;
      background: transparent;
      color: #60776a;
      font: inherit;
      font-size: 11px;
      font-weight: 600;
      line-height: 1.2;
      text-align: center;
      text-decoration: none;
      cursor: pointer;
    }
    .finance-mobile-navigation-row > :is(a, button)[aria-current="page"] {
      color: #087f5b;
      font-weight: 700;
    }
    .finance-mobile-navigation :is(a, button):focus-visible {
      outline: 2px solid #087f5b;
      outline-offset: 2px;
    }
    .finance-mobile-more {
      position: absolute;
      left: 12px;
      right: 12px;
      bottom: calc(100% + 8px);
      display: grid;
      gap: 2px;
      max-width: 540px;
      max-height: min(65dvh, 420px);
      overflow-y: auto;
      margin: auto;
      padding: 8px;
      border: 1px solid #dce8e0;
      border-radius: 16px;
      background: #fff;
      box-shadow: 0 14px 42px #0b3d3226;
    }
    .finance-mobile-more[hidden] {
      display: none;
    }
    .finance-mobile-more a, .finance-mobile-more .finance-pwa-install > button {
      gap: 12px;
    }
    .finance-mobile-more a {
      display: flex;
      align-items: center;
      min-height: 48px;
      padding: 10px 12px;
      color: #18352c;
      font-size: 14px;
    }
    .finance-mobile-more a[aria-current="page"] {
      color: #087f5b;
      background: #edf7f0;
      box-shadow: none;
    }
    .finance-progress {
      bottom: calc(86px + env(safe-area-inset-bottom));
    }
  }

  .finance-category-picker { border:0; padding:0; margin:0; min-width:0; }
  .finance-category-picker legend { font-weight:600; margin-bottom:12px; }
  .finance-category-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; max-height:250px; overflow-y:auto; padding:4px; }
  .finance-category-list label { display:flex; align-items:center; gap:10px; padding:10px; background:#f5f9f6; border-radius:8px; cursor:pointer; }
  .finance-category-list input[type="checkbox"] { width:18px; height:18px; flex-shrink:0; accent-color:#087f5b; }
  .finance-category-list span, .finance-category-selected { overflow-wrap:anywhere; }
  @media(max-width:700px){.finance-category-list { grid-template-columns:1fr; }}
  .finance-reports.stack,
  .finance-reports > .finance-report-options {
    row-gap: clamp(24px, 3vw, 32px);
  }
  .finance-report-types {
    border: 0;
    padding: 0;
    margin: 0;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }
  .finance-report-types legend {
    font-weight: 600;
    margin-bottom: 12px;
    font-size: 13px;
  }
  .finance-report-types[data-administrative] {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .finance-delivery-fields { padding: 0; margin: 0; border: 0; min-width: 0; }
  .finance-delivery-actions { flex-wrap: wrap; gap: 8px; }
  .finance-delivery-tabs { overflow-x: auto; }
  .finance-delivery-tabs button { white-space: nowrap; }
  .finance-delivery-undo { color: #993b42; }
  .finance-delivery-badge { white-space: nowrap; }
  .finance-delivery-badge.is-pending { background: #f0f3f1; color: #56685f; }
  .finance-delivery-badge.is-delivered { background: #e7f5ec; color: #176348; }
  .finance-delivery-badge.is-late { background: #fce6e8; color: #a62f3d; }
  .finance-delivery-table th:last-child { text-align: right; }
  .finance-delivery-table th:last-child, .finance-delivery-table td:last-child { padding-right: 0; }
  .finance-delivery-table td:last-child { width: 100px; }
  .finance-delivery-origin, .finance-delivery-origin a { display: inline-flex; align-items: center; gap: 6px; }
  .finance-delivery-origin a { white-space: nowrap; }
  .finance-delivery-table td:last-child .finance-delivery-actions { display: flex; flex-flow: row nowrap; justify-content: flex-end; gap: 6px; }
  .finance-deliveries .empty h3 { color: #52695e; }
  .finance-deliveries .empty p { margin: 8px 0 0; }
  .finance-delivery-desktop-notice > svg { color: #087f5b; }
  .finance-report-delivery-link { color: #52695e; text-decoration: none; }
  .finance-report-delivery-link > span { flex: 1; }
  .finance-report-delivery-link:hover { background: #f3f9f5; border-color: #87b8a5; }
  @media (min-width: 761px) {
    .finance-settings-catalog { --catalog-actions-width: 180px; }
    .finance-settings-heading { display: grid; grid-template-columns: minmax(0, 1fr) var(--catalog-actions-width); }
    .finance-settings-heading > button { width: 100%; white-space: nowrap; }
    .finance-settings-table { table-layout: fixed; }
    .finance-settings-table col:nth-child(1) { width: 36%; }
    .finance-settings-table col:nth-child(3) { width: 116px; }
    .finance-settings-table col:nth-child(4) { width: var(--catalog-actions-width); }
    .finance-settings-table td { overflow-wrap: anywhere; }
    .finance-settings-table th:last-child, .finance-settings-table td:last-child { padding-left: 0; padding-right: 0; }
  }
  @media (max-width: 760px) {
    .finance-settings-table colgroup { display: none; }
  }
  .finance-delivery-undo { text-align: left; background: transparent; border: 0; padding: 8px 0; cursor: pointer; }
  .finance-deliveries input[type="checkbox"], .finance-informative-options input[type="checkbox"] { width: auto; }
  .finance-informative-period {
    display: grid;
    align-items: end;
    grid-template-columns: repeat(2, minmax(0, 1fr)) auto;
    gap: 16px;
  }
  .finance-informative-columns {
    border: 0;
    padding: 0;
    margin: 0;
    display: flex;
    gap: 16px;
    flex-wrap: wrap;
  }
  .finance-informative-columns legend {
    font-size: 13px;
    font-weight: 600;
    margin-bottom: 10px;
  }
  .finance-informative-columns label {
    display: flex;
    align-items: center;
    flex-direction: row;
    gap: 8px;
    cursor: pointer;
  }
  .finance-informative-columns input {
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: #087c59;
  }
  @media (max-width: 900px) {
    .finance-report-types[data-administrative] { grid-template-columns: 1fr; }
  }
  @media (max-width: 480px) {
    .finance-informative-period { grid-template-columns: 1fr; }
  }
  .finance-report-option {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 12px;
    padding: 20px;
    border: 1px solid #dce6e0;
    border-radius: 12px;
    cursor: pointer;
  }
  .finance-report-option[data-selected="true"] {
    border-color: #148361;
    background: #eff8f2;
  }
  .finance-report-option:focus-within {
    outline: 2px solid #87b8a5;
    outline-offset: 2px;
  }
  .finance-report-option input {
    width: 16px;
    height: 16px;
    margin: 0;
    flex-shrink: 0;
    accent-color: #087c59;
  }
  .finance-report-option svg {
    flex-shrink: 0;
    color: #087c59;
  }
  .finance-report-option strong {
    font-weight: 700;
    display: block;
    font-size: 14px;
    line-height: 1.5;
  }
  .finance-report-option small {
    display: block;
    color: #586e63;
    font-size: 12px;
    margin-top: 4px;
    font-weight: 400;
  }
  .finance-report-controls {
    display: flex;
    align-items: flex-end;
    gap: 16px;
    flex-wrap: wrap;
  }
  .finance-report-controls > :is(label,.finance-picker-field) {
    min-width: 240px;
    flex: 1;
  }
  .finance-informative-period > button,
  .finance-report-controls > button {
    height: 48px;
    min-height: 48px;
    min-width: 180px;
    padding: 8px 18px;
  }
  .finance-report-empty {
    text-align: center;
    display: grid;
    gap: 12px;
    padding: 42px 20px;
    justify-items: center;
    color: #526b5d;
  }
  .finance-report-empty svg {
    color: #087c59;
  }
  .finance-report-empty h2 {
    color: #183d2e;
  }
  .finance-report-empty small {
    font-size: 12px;
  }
  .finance-report-link {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border: 1px solid #b8d2c4;
    border-radius: 8px;
    padding: 10px 14px;
    color: #096548;
    text-decoration: none;
    font-weight: 600;
    font-size: 13px;
  }
  .finance-report-link:hover {
    background: #edf6f0;
  }
  .finance-report-error {
    background: #fff1f0;
    color: #922b30;
  }
  @media (max-width: 760px) {
    .finance-reports .card {
      padding: 18px;
    }
    .finance-report-types {
      grid-template-columns: 1fr;
    }
    .finance-report-controls {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
    }
    .finance-report-controls > :is(label,.finance-picker-field) {
      min-width: 0;
      width: 100%;
      flex-basis: 100%;
    }
    .finance-report-controls > button {
      width: 100%;
      min-width: 0;
      min-height: 48px;
    }
    .finance-report-option {
      padding: 15px;
    }
    .finance-report-ready .row {
      flex-wrap: wrap;
    }
    .finance-report-ready-actions {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      width: 100%;
      gap: 8px;
    }
    .finance-report-ready-actions .finance-report-link {
      justify-content: center;
      min-height: 48px;
      width: 100%;
    }
    .finance-receipt-controls {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-items: stretch;
      width: 100%;
      gap: 12px;
    }
    .finance-receipt-controls > * {
      width: 100%;
      min-width: 0;
    }
    .finance-receipt-controls button {
      min-height: 48px;
    }
    .finance .financial-receipt {
      width: min(100%, 80mm);
    }
  }
`;
