# AQVERO deployment guide

This repository is the source for the main AQVERO directory and its individual tools. Keep all projects connected to the same `main` branch so one codebase remains the source of truth.

## Free separate addresses with Cloudflare Pages

Create one Cloudflare Pages project per site. For each project choose **Connect to Git**, select this repository, and use:

| Site | Build command | Build output directory |
|---|---|---|
| Main AQVERO platform | Leave blank | `/` |
| BeforeYouShare | Leave blank | `tools/before-you-share` |
| Image Toolkit | Leave blank | `tools/image-toolkit` |

For future tools, create a folder such as `tools/tax-calculator` and create another Pages project whose output directory is that folder.

Cloudflare will assign each Pages project its own `*.pages.dev` address, subject to the project name being available. These are separate hosted addresses, not separately purchased custom domains.

## Custom domains later

A custom domain such as `tax.example.com` or `taxcalculator.com` requires control of that domain and DNS configuration. Add it to the corresponding Pages project when a domain is owned. Do not buy domains or change the current live homepage URL until the brand and budget decision is final.

## Keep names and branding changeable

- Treat the parent brand name, each tool's display name, and each tool's URL/project name as separate settings.
- When changing the parent brand, update the homepage, page titles, visible brand labels, footer, README and tool return links.
- A tool can be renamed independently without changing its functionality.
- A Cloudflare Pages project name controls its free `pages.dev` hostname. Changing that project name can change its hostname, so update links and test the new deployment before retiring the old address.
- Do not use a tool's display name as a hard-coded assumption in calculations or processing logic.

## Deployment checks

After each commit, check the deployment for each affected Pages project in Cloudflare. Test the homepage, each tool's direct URL, mobile layout, and the tool's link back to the main platform. A successful GitHub commit alone does not confirm that every Pages project has deployed successfully.
