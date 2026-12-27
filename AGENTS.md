# Architecture rules
- Store operational currency on each company and use the shared currency formatter in tenant and public booking views; this keeps tenants isolated and avoids implicitly converting amounts or changing SaaS subscription billing.
- Derive the operational country from company.currency (BRL=Brazil, EUR=Portugal) and use companyRegion for tenant phone input and validation; this keeps the existing currency preference as the single regional source of truth. Store Portuguese NIF separately from Brazilian CNPJ to preserve documents when switching countries.
