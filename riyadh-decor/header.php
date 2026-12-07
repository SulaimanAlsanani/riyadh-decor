<!doctype html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="<?php bloginfo('charset'); ?>">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <?php if (is_front_page()): ?>
    <?php $hero_desktop = rd_hero_desktop_file(); ?>
    <link rel="preload" as="image" imagesrcset="<?php echo esc_url(rd_asset('majlis-sm.webp')); ?> 768w, <?php echo esc_url(rd_asset($hero_desktop)); ?> <?php echo $hero_desktop === 'majlis-desktop-opt.webp' ? 1280 : 1440; ?>w" imagesizes="100vw" fetchpriority="high">
    <link rel="preload" as="font" type="font/woff2" crossorigin href="<?php echo esc_url(rd_asset('almarai-5.woff2')); ?>">
    <?php endif; ?>
    <link rel="preload" as="font" type="font/woff2" crossorigin href="<?php echo esc_url(rd_asset('almarai-1.woff2')); ?>">
    <?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<a class="rd-skip" href="#content">انتقل إلى المحتوى</a>
<header class="rd-header rd-polished-header rd-header-v13 rd-header-v17 rd-header-v31 rd-header-v35 rd-header-categories">
    <div class="rd-topbar"><div class="rd-shell"><span>الديكور والتشطيبات الداخلية والخارجية · الرياض</span><div><a href="<?php echo esc_url(rd_tel()); ?>"><bdi><?php echo esc_html(rd_phone()); ?></bdi></a><a href="<?php echo esc_url(rd_wa()); ?>" target="_blank" rel="noopener">واتساب</a></div></div></div>
    <div class="rd-shell rd-header-inner">
        <?php if (has_custom_logo()): ?>
            <div class="rd-brand"><?php the_custom_logo(); ?><span>ديكورات الرياض</span></div>
        <?php else: ?>
            <a class="rd-brand" href="<?php echo esc_url(rd_url()); ?>">
                <img src="<?php echo esc_url(rd_asset('logo.png')); ?>" width="70" height="70" decoding="async" fetchpriority="low" alt="">
                <span>ديكورات الرياض<small>ديكور وتشطيبات</small></span>
            </a>
        <?php endif; ?>
        <button class="rd-menu-toggle" type="button" aria-expanded="false" aria-controls="rd-navigation"><?php rd_icon('menu'); ?> القائمة</button>
        <nav class="rd-navigation" id="rd-navigation" data-initial-menu aria-label="القائمة الرئيسية">
            <a href="<?php echo esc_url(rd_url()); ?>"<?php if (is_front_page()) echo ' aria-current="page"'; ?>>الرئيسية</a>
            <?php
            $nav_services = rd_services();
            $nav_groups = rd_service_groups();
            $nav_seen = [];
            foreach ($nav_groups as $group_key => [$label, $slugs]):
                $available = array_intersect_key($nav_services, array_fill_keys($slugs, true));
                if (!$available) continue;
            ?>
            <details class="rd-service-nav rd-service-category" data-nav-disclosure data-nav-category="<?php echo esc_attr($group_key); ?>">
                <summary><?php echo esc_html($label); ?></summary>
                <div class="rd-nav-tray rd-mega rd-category-tray">
                    <div class="rd-mega-group">
                        <?php foreach ($slugs as $slug): if (!isset($available[$slug]) || isset($nav_seen[$slug])) continue; $nav_seen[$slug] = true; ?>
                        <a href="<?php echo esc_url(rd_url('services/' . $slug)); ?>"><?php echo esc_html($nav_services[$slug]['short']); ?></a>
                        <?php endforeach; ?>
                    </div>
                    <div class="rd-mega-bottom"><a href="<?php echo esc_url(add_query_arg('group', $group_key, rd_url('services'))); ?>">عرض القسم ←</a><a href="<?php echo esc_url(rd_url('services')); ?>">جميع الخدمات ←</a></div>
                </div>
            </details>
            <?php endforeach; ?>
            <?php if ($remaining = array_diff_key($nav_services, $nav_seen)): ?>
            <details class="rd-service-nav rd-service-category" data-nav-disclosure data-nav-category="other">
                <summary>خدمات أخرى</summary>
                <div class="rd-nav-tray rd-mega rd-category-tray"><div class="rd-mega-group">
                <?php foreach ($remaining as $slug => $service): ?><a href="<?php echo esc_url(rd_url('services/' . $slug)); ?>"><?php echo esc_html($service['short']); ?></a><?php endforeach; ?>
                </div><div class="rd-mega-bottom"><a href="<?php echo esc_url(rd_url('services')); ?>">جميع الخدمات ←</a></div></div>
            </details>
            <?php endif; ?>
            <a href="<?php echo esc_url(rd_url('gallery')); ?>">معرض الأعمال</a>
            <a href="<?php echo esc_url(rd_url('about')); ?>">من نحن</a>
            <form class="rd-search rd-nav-search-v23" role="search" method="get" action="<?php echo esc_url(home_url('/')); ?>"><label class="rd-visually-hidden" for="rd-nav-search-input">بحث في الموقع</label><input id="rd-nav-search-input" type="search" name="s" placeholder="بحث" required><button type="submit" aria-label="بحث"><?php rd_icon('zoom'); ?></button></form>
            <a class="rd-mobile-contact" href="<?php echo esc_url(rd_url('contact')); ?>">تواصل معنا</a>
        </nav>
        <a class="rd-header-favorite" href="<?php echo esc_url(rd_url('favorites')); ?>" aria-label="المفضلة" title="المفضلة"<?php if (is_page('favorites')) echo ' aria-current="page"'; ?>><?php rd_icon('heart'); ?></a>
        <a class="rd-button rd-button-solid rd-header-cta" href="<?php echo esc_url(rd_url('contact')); ?>">اطلب عرض سعر</a>
    </div>
</header>
