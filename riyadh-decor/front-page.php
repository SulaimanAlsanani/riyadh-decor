<?php
get_header();
$services = rd_services();
$hero_photos = [
    'laser-wood-04.jpg',
    'bedroom-cream-upholstery.jpg',
    'tv-wall-stone-panels.jpg',
    'wood-partitions-06.jpg',
    'shades-and-screens-04.jpg',
    'carved-wood-02.jpg',
    'bedroom-wood-panels.jpg',
    'flooring-04.jpg',
    'tv-wall-stone-fireplace.jpg',
    'foam-trim-04.jpg',
    'shades-and-screens-13.jpg',
];
$category_summaries = [
    'decor' => 'مرايا وديكورات جدران وغرف نوم.',
    'wood-glass' => 'فواصل وخزائن وأعمال خشب وزجاج.',
    'finishing' => 'أسقف وأرضيات ودهانات وأعمال ترميم.',
    'outdoor' => 'ملاحق أسطح وسواتر ومظلات.',
];
?>
<main id="content" class="rd-luxury-home rd-home-v13 rd-home-v14 rd-home-v17 rd-home-v20 rd-home-v23 rd-home-v31 rd-home-v32-flow">
    <section class="rd-hero" aria-labelledby="rd-hero-title" data-hero-banners>
        <?php rd_image('majlis', ['alt' => '', 'loading' => 'eager', 'fetchpriority' => 'high', 'sizes' => '100vw', 'class' => 'rd-hero-image']); ?>
        <?php foreach ($hero_photos as $photo): ?>
            <template data-hero-photo><?php rd_image($photo, ['alt' => '', 'sizes' => '100vw', 'class' => 'rd-hero-slide']); ?></template>
        <?php endforeach; ?>
        <div class="rd-shell rd-hero-content"><div class="rd-hero-copy">
            <h1 id="rd-hero-title"><?php echo esc_html(get_theme_mod('rd_hero_title', 'الديكور والتشطيبات في الرياض')); ?></h1>
            <p><?php echo esc_html(get_theme_mod('rd_hero_text', 'تنفيذ أعمال الديكور الداخلي والتشطيبات والأعمال الخارجية وفق متطلبات المشروع.')); ?></p>
            <div class="rd-actions">
                <a class="rd-button rd-button-solid" href="#quick-quote">اطلب عرض سعر</a>
                <a class="rd-button rd-button-light" href="<?php echo esc_url(rd_url('gallery')); ?>">معرض التصاميم</a>
            </div>
        </div>
        </div>
        <div class="rd-hero-controls" data-hero-controls hidden role="group" aria-label="صور البنر">
            <button type="button" data-hero-direction="-1">السابق</button>
            <span class="rd-hero-count" data-hero-count aria-live="off"></span>
            <button type="button" data-hero-direction="1">التالي</button>
            <button type="button" data-hero-toggle>إيقاف العرض</button>
        </div>
    </section>

    <nav class="rd-jump" aria-label="أقسام الصفحة الرئيسية"><div class="rd-shell">
        <a href="#services">الخدمات</a>
        <a href="#design-gallery">معرض التصاميم</a>
        <a href="#steps">خطوات المشروع</a>
        <a href="#request">طلب عرض سعر</a>
    </div></nav>

    <section class="rd-shell rd-home-intro" aria-label="مجالات الديكور والتشطيب">
        <div><h2>مجالات العمل</h2></div>
        <div class="rd-home-intro-links rd-visual-categories">
            <?php foreach (rd_service_groups() as $group => [$label, $slugs]): ?>
                <?php $cover = ['decor'=>'bedrooms','wood-glass'=>'wood-partitions','finishing'=>'flooring','outdoor'=>'shades-and-screens'][$group] ?? $slugs[0]; ?>
                <a href="<?php echo esc_url(add_query_arg('group', $group, rd_url('services'))); ?>">
                    <?php rd_image($group === 'finishing' ? 'finishing-renovation-cover' : $services[$cover]['image'], ['alt'=>'', 'sizes'=>'(max-width: 780px) 45vw, 25vw']); ?>
                    <span class="rd-category-copy"><strong><?php echo esc_html($label); ?></strong><?php rd_card_description($category_summaries[$group] ?? ''); ?><span class="rd-card-eye">عرض الخدمات</span></span>
                </a>
            <?php endforeach; ?>
        </div>
    </section>
    <section class="rd-shell rd-section" id="services">
        <?php rd_heading('جميع الخدمات', ''); ?>
        <?php foreach (rd_service_groups() as $group => [$label, $slugs]): ?>
            <?php
                $group_services = [];
                foreach ($slugs as $slug) {
                    if (isset($services[$slug])) $group_services[$slug] = $services[$slug];
                }
                if (!$group_services) continue;
                if (isset($group_services['mirrors'])) $group_services['mirrors']['card_title'] = 'تفصيل المرايا العادية والمعتّقة';
                if (isset($group_services['building-finishing'])) $group_services['building-finishing']['image'] = 'finishing-renovation-cover';
            ?>
            <section class="rd-home-service-group" data-home-service-group="<?php echo esc_attr($group); ?>" aria-labelledby="rd-home-group-<?php echo esc_attr($group); ?>">
                <h3 class="rd-home-group-title" id="rd-home-group-<?php echo esc_attr($group); ?>"><?php echo esc_html($label); ?></h3>
                <?php rd_service_cards($group_services, 'services', true, true); ?>
            </section>
        <?php endforeach; ?>
    </section>

    <section class="rd-shell rd-section rd-home-discovery" id="choose-by-space">
        <?php rd_heading('ابدأ من المساحة التي تريد تطويرها'); ?>
        <?php
        $spaces = rd_space_content();
        rd_space_cards(array_intersect_key($spaces, array_flip([
            'entrance-decor', 'outdoor-decor', 'home-renovation',
        ])));
        ?>
    </section>

    <section id="quick-quote" class="rd-shell rd-quick-quote" aria-labelledby="rd-quick-title">
<div><h2 id="rd-quick-title">طلب عرض سعر</h2></div>
<form action="<?php echo esc_url(rd_url('contact')); ?>" method="get" class="rd-quick-form" data-quick-quote>
<label for="rd-quick-service">نوع الخدمة</label><select id="rd-quick-service" name="service" required><option value="">اختر من الخدمات</option><?php foreach ($services as $slug => $service): ?><option value="<?php echo esc_attr($slug); ?>"><?php echo esc_html($service['short']); ?></option><?php endforeach; ?></select><button type="submit" class="rd-button rd-button-solid">متابعة طلب السعر</button>
</form></section>

    <section class="rd-ideas rd-section" id="design-gallery" aria-labelledby="rd-gallery-title">
        <div class="rd-shell">
            <div class="rd-section-head">
                <div><h2 id="rd-gallery-title">معرض التصاميم</h2></div>
                <a class="rd-button rd-button-line" href="<?php echo esc_url(rd_url('gallery')); ?>">جميع التصاميم</a>
            </div>
            <div class="rd-featured-gallery rd-editorial-gallery">
                <?php foreach (['bedrooms', 'tv-walls', 'wood-partitions', 'flooring', 'suspended-ceilings', 'shades-and-screens'] as $slug):
                    if (!isset($services[$slug])) continue;
                    $service = $services[$slug];
                    $pictures = array_values(array_diff($service['portfolio'] ?? [], [$service['image']]));
                    $picture = $pictures[0] ?? $service['image'];
                    ?>
                    <a class="rd-gallery-tile" href="<?php echo esc_url(rd_url('gallery/' . $slug)); ?>">
                        <?php rd_image($picture, ['alt' => '', 'sizes'=>'(max-width: 639px) 46vw, 33vw']); ?>
                        <span><?php rd_service_card_badge($slug); ?><strong><?php echo esc_html($service['short']); ?></strong><?php rd_card_description($service['intro']); ?><span class="rd-card-eye">عرض التصاميم</span></span>
                    </a>
                <?php endforeach; ?>
            </div>
        </div>
    </section>

    <section class="rd-shell rd-section rd-home-discovery rd-home-feature-banners" aria-labelledby="rd-feature-banners-title">
        <div class="rd-section-head"><h2 id="rd-feature-banners-title">تصاميم حسب احتياجك</h2></div>
        <div class="rd-feature-banner-grid">
            <?php foreach ([
                ['tv-walls', 'tv-wall-backlit-wood.jpg', 'جدران التلفزيون', 'استكشف التصاميم'],
                ['wood-partitions', 'wood-partitions-01.jpg', 'الفواصل الخشبية', 'شاهد خيارات الفواصل'],
                ['shades-and-screens', 'shades-and-screens-01.jpg', 'المظلات والسواتر', 'تصفّح التصاميم الخارجية'],
            ] as [$service, $image, $title, $action]): ?>
                <a class="rd-feature-banner" href="<?php echo esc_url(rd_url('gallery/' . $service)); ?>">
                    <?php rd_image($image, ['alt' => '', 'sizes' => '(max-width: 640px) 92vw, 31vw']); ?>
                    <span><strong><?php echo esc_html($title); ?></strong><small><?php echo esc_html($action); ?></small></span>
                </a>
            <?php endforeach; ?>
        </div>
    </section>

    <section class="rd-shell rd-section rd-home-discovery" id="project-tools">
        <?php rd_heading('أدوات تجهيز المشروع'); ?>
        <div class="rd-home-tool-grid">
            <a href="<?php echo esc_url(rd_url('contact') . '#estimate'); ?>">
                <strong>احسب المساحة</strong>
                <span>أدخل المقاسات لمعرفة المساحة التقديرية.</span>
            </a>
            <a href="<?php echo esc_url(rd_url('material-compare')); ?>">
                <strong>قارن الخامات</strong>
                <span>راجع الاستخدام والعناية قبل اختيار العينة.</span>
            </a>
            <a href="<?php echo esc_url(rd_url('contact') . '#project-planner'); ?>">
                <strong>جهّز ملف المشروع</strong>
                <span>اجمع المقاسات والكميات والتصاميم في مكان واحد.</span>
            </a>
        </div>
    </section>

    <?php $featured_guides = rd_guides(3); ?>
    <?php if ($featured_guides->have_posts()): ?>
        <section class="rd-shell rd-section rd-home-discovery" id="latest-guides">
            <?php rd_heading('أحدث الأدلة', '', rd_url('guides'), 'جميع الأدلة'); ?>
            <div class="rd-cards"><?php rd_guide_cards($featured_guides); ?></div>
        </section>
    <?php endif; ?>

    <section class="rd-shell rd-section rd-home-steps" id="steps">
        <?php rd_heading('مراحل تنفيذ المشروع', '', rd_url('project-planning'), 'دليل تجهيز المشروع'); ?>
        <ol class="rd-steps" role="list" aria-label="مراحل تجهيز المشروع">
            <li><h3>تحديد المتطلبات</h3><p>تحديد نوع العمل والموقع والمقاسات الأولية.</p></li>
            <li><h3>مراجعة المقاسات والخامات</h3><p>معاينة الأسطح واختيار الخامات والتشطيبات.</p></li>
            <li><h3>اعتماد نطاق العمل</h3><p>اعتماد بنود العرض والتركيب والمدة المتوقعة.</p></li>
            <li><h3>التسليم والمراجعة</h3><p>مراجعة الأعمال وفق المواصفات المتفق عليها.</p></li>
        </ol>
    </section>

    <section class="rd-shell rd-section rd-request-section rd-home-request" id="request">
        <div>
            <h2>تفاصيل طلب المشروع</h2>
            <p>يمكنك إرفاق صور الموقع في واتساب.</p>
        </div>
        <?php rd_request_form('', true); ?>
    </section>
<a class="rd-mobile-quote rd-button rd-button-solid" data-mobile-quote aria-label="الانتقال إلى نموذج طلب عرض السعر" href="#quick-quote" hidden>اطلب عرض سعر <span aria-hidden="true">←</span></a>
</main>
<?php get_footer(); ?>
