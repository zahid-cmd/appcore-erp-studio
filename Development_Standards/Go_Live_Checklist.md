# Go-Live Checklist (per client)

Launch : 1 January 2027. Clients : Moto Zone, Moto Corner and MABS Union Motors
Ltd. All three start NEW on the purchased live server (owner 2026-12-28) :
a new database each, nothing moved from the old ones. skyhost keeps a nightly
copy (`Deploy_Agent\Standby\README.md`). One copy of this list is worked
through for each client. Tick a line only after it was seen on the client's own screen.

Rule from 2026-12-27 : code freeze. Only a fix that stops a client goes in.

## A. Before any client (once)

- [ ] All work committed and pushed (main).
- [ ] Development database : every new script run, API restarted, one full
      pass of `Development_Standards\Test_Cases\Full_Cycle_Test_Checklist.md`.
- [ ] Back-dated offers test setting is OFF (done in code 2026-12-27).
- [ ] A release is built in the Deployment Center and kept as the launch release.

## B. Database of the client

- [ ] The template database is up to date : every script of the development
      database is also in the template (`Database_Compare.cmd` shows no
      difference between them).
- [ ] Console : register the client, set its company / branch / user limits
      and modules, press Create database.
- [ ] The new database holds no test rows (no test customers, vouchers, stock).
- [ ] NEVER run on a client : any `TestClear_*.sql`, `Database_Reset_Clients.cmd`,
      anything in a `one-off` folder.

## C. Deploy

- [ ] Deploy the launch release from the Deployment Center (ERP).
- [ ] Health check green, client address opens, login works.
- [ ] Rollback release known (the one before).

## D. Setup on the client screen (these start empty on every client)

- [ ] Company, branches, wings, business lines. Corporate Office branch
      (wing 00) and Central Cash where payments are made centrally.
- [ ] Financial year open; voucher numbering.
- [ ] Posting Setup ledgers : VAT Payable (SP / AC / Service Charges) and VAT
      Reimbursement, Registration (Surplus / Forfeited, Tax Token, Ownership
      Transfer), Payroll and Provident Fund, Fixed Assets, EMI incomes,
      Opening Stock SP / AC, Price Adjustment, Inter-Branch.
- [ ] Money accounts per branch : Cash, Petty Cash, Bank, POS, MFS.
- [ ] Departments (by wing), designations with workshop role ticks, people.
- [ ] Users through Access Requests (a user added on User Profile gets no
      password). Roles, Activity Assignment : also tick View for each
      Operation Guideline page.
- [ ] System Configurations switches read once with the client : cash
      remittance block, draft print, gift accessory sale, VAT included in MRP,
      net cost in fraction, show VAT on prints, campaign on counter sale.
- [ ] Products, price cards (supplier price card for bikes), price list.
- [ ] Registration fees and costs; membership cards, policies, services;
      service policy (General Service), labor chart, customized services, bays.
- [ ] Terms and conditions, print headers, brand pack.

## E. Opening balances

- [ ] Opening Stock : Motor Bikes (supplier chosen), Spare Parts, Accessories.
- [ ] Customer and supplier opening dues; ledger opening balances.
- [ ] Trial balance read and agreed with the client's accountant.

## F. First day

- [ ] One real document of each kind posted with the client watching :
      purchase, sale (cash and credit), receipt, service job to delivery.
- [ ] Day end : cash remittance and the day's journals read.
- [ ] Nightly database backup seen in the backup folder next morning.

## Not in the launch (after it)

Warranty Management, Bangla wording pass of the guidelines, server permission
checks on voucher / settings pages, password box on User Profile, the other
findings listed in the session notes.
