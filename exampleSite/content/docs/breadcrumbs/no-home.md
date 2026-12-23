+++
title = "Trail Without Home"
description = "The same depth as its sibling, with breadcrumbHome = false, so the visible trail starts at the section."
date = 2026-09-11T09:15:00-08:00
homeFeatureIcon = "fa-solid fa-angles-right"
breadcrumbHome = false
tags = ["breadcrumbs","navigation"]
+++

The trail above reads `Docs » Breadcrumbs`. [Three Levels Deep](../three-levels-deep/) sits at the same depth and reads `Home » Docs » Breadcrumbs`.

Use this when your logo already links home. Only the visible trail changes: the `BreadcrumbList` JSON-LD still starts with Home.

Set it per page in front matter, as here, or site-wide in `hugo.toml` under `[params]`.
