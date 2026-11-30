<?php
get_header();
$services = rd_services();
?>
<main id="content" class="rd-luxury-home rd-home-v13 rd-home-v14 rd-home-v17 rd-home-v20 rd-home-v23 rd-home-v31 rd-home-v32-flow">
    <section class="rd-hero" aria-labelledby="rd-hero-title">
        <?php rd_image('majlis', ['alt' => '', 'loading' => 'eager', 'fetchpriority' => 'high', 'sizes' => '100vw', 'class' => 'rd-hero-image']); ?>
        <div class="rd-shell rd-hero-content"><div class="rd-hero-copy">
            <p class="rd-kicker">ديكورات الرياض · تصميم وتشطيب</p>
            <h1 id="rd-hero-title"><?php echo esc_html(get_theme_mod('rd_hero_title', 'نصنع من مساحتك مكانًا يليق بك')); ?></h1>
            <p><?php echo esc_html(get_theme_mod('rd_hero_text', 'ديكور وتشطيبات داخلية وخارجية في الرياض، من اختيار الخامات إلى تفاصيل التنفيذ، بما يلائم ذوقك ومساحتك.')); ?></p>
            <div class="rd-actions">
                <a class="rd-button rd-button-solid" href="#quick-quote">اطلب عرض سعر</a>
                <a class="rd-button rd-button-light" href="<?php echo esc_url(rd_url('gallery')); ?>">استكشف التصاميم</a>
            </div>
        </div>
        </div>
        <div class="rd-hero-proof"><strong><?php echo esc_html(number_format_i18n(count($services))); ?></strong><span>خدمة للديكور والتشطيب</span></div>
        <div class="rd-hero-caption">صورة توضيحية لتصميم مجلس بلمسات خشبية</div>
    </section>

    <nav class="rd-jump" aria-label="أقسام الصفحة الرئيسية"><div class="rd-shell">
        <a href="#services">الخدمات</a>
        <a href="#design-gallery">معرض التصاميم</a>
        <a href="#steps">خطوات المشروع</a>
        <a href="#request">طلب عرض سعر</a>
    </div></nav>

    <section class="rd-shell rd-home-intro" aria-label="مجالات الديكور والتشطيب">
        <div><span class="rd-gallery-kicker">رؤيتك تبدأ من هنا</span><h2>كل مساحة تستحق طابعها الخاص</h2><p>أربعة مجالات تجمع حلول الديكور والتشطيب والأعمال الخارجية لتجد ما يحتاجه مشروعك.</p></div>
        <div class="rd-home-intro-links rd-visual-categories">
            <?php foreach (rd_service_groups() as $group => [$label, $slugs]): ?>
                <?php $cover = ['decor'=>'bedrooms','wood-glass'=>'wood-partitions','finishing'=>'flooring','outdoor'=>'shades-and-screens'][$group] ?? $slugs[0]; ?>
                <a href="<?php echo esc_url(add_query_arg('group', $group, rd_url('services'))); ?>">
                    <?php rd_image($services[$cover]['image'], ['alt'=>'', 'sizes'=>'(max-width: 780px) 45vw, 25vw']); ?>
                    <span class="rd-category-copy"><strong><?php echo esc_html($label); ?></strong><small><?php echo esc_html(number_format_i18n(count(array_intersect($slugs,array_keys($services))))); ?> خدمات <span aria-hidden="true">←</span></small></span>
                </a>
            <?php endforeach; ?>
        </div>
    </section>
    <section class="rd-shell rd-section" id="services">
        <?php rd_heading('خدمات تصنع الفرق في كل تفصيل', 'من المرايا وخلفيات الجدران إلى الأرضيات والدهانات، اختر ما ينسجم مع هوية مكانك.', rd_url('services'), 'جميع الخدمات'); ?>
        <?php rd_service_cards(array_intersect_key($services,array_flip(['mirrors','bedrooms','tv-walls','wood-partitions','flooring','painting']))); ?>
    </section>

    <section id="quick-quote" class="rd-shell rd-quick-quote" aria-labelledby="rd-quick-title">
<div><span class="rd-gallery-kicker">خطوة نحو التنفيذ</span><h2 id="rd-quick-title">ابدأ مشروعك بخدمة تناسبك</h2><p>حدد الخدمة المطلوبة لنساعدك في توضيح نطاق العمل وطلب عرض السعر.</p></div>
<form action="<?php echo esc_url(rd_url('contact')); ?>" method="get" class="rd-quick-form" data-quick-quote>
<label for="rd-quick-service">نوع الخدمة</label><select id="rd-quick-service" name="service" required><option value="">اختر من الخدمات</option><?php foreach ($services as $slug => $service): ?><option value="<?php echo esc_attr($slug); ?>"><?php echo esc_html($service['short']); ?></option><?php endforeach; ?></select><button type="submit" class="rd-button rd-button-solid">متابعة طلب السعر</button>
</form></section>

    <section class="rd-ideas rd-section" id="design-gallery" aria-labelledby="rd-gallery-title">
        <div class="rd-shell">
            <div class="rd-section-head">
                <div><p class="rd-gallery-kicker">أفكار تستحق المشاهدة</p><h2 id="rd-gallery-title">لكل ذوق حكاية… ولكل مساحة إلهام</h2><p>استكشف نماذج الديكور والتشطيبات، واحفظ الأفكار الأقرب إلى رؤيتك.</p></div>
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
                        <?php rd_image($picture, ['alt' => '', 'sizes'=>'(max-width: 780px) 48vw, 33vw']); ?>
                        <span><strong><?php echo esc_html($service['short']); ?></strong><small>استكشف التصاميم <span aria-hidden="true">←</span></small></span>
                    </a>
                <?php endforeach; ?>
            </div>
        </div>
    </section>

    <section class="rd-shell rd-home-banner rd-split-banner" aria-labelledby="rd-home-banner-title">
        <?php rd_image($services['tv-walls']['image'], ['sizes'=>'(max-width: 780px) 95vw, 50vw']); ?>
        <div class="rd-home-banner-content"><span class="rd-kicker">جمال يجمع العائلة</span><h2 id="rd-home-banner-title">جدار تلفزيون يمنح صالتك حضورًا مميزًا</h2><p>تناغم الخامات والألوان والتفاصيل يحوّل جدار التلفزيون إلى نقطة محورية في المكان.</p><div class="rd-actions rd-banner-actions"><a class="rd-button rd-button-solid" href="<?php echo esc_url(add_query_arg('service','tv-walls',rd_url('contact'))); ?>">ابدأ بطلب عرض سعر</a> <a class="rd-button rd-button-light" href="<?php echo esc_url(rd_url('gallery/tv-walls')); ?>">استكشف الخلفيات</a></div></div>
    </section>

    <section class="rd-shell rd-section rd-home-steps" id="steps">
        <?php rd_heading('رحلة مشروعك، خطوة بخطوة', 'من معاينة التفاصيل إلى مراجعة التشطيب، تعرّف على خطوات تحديد نطاق مشروعك.', rd_url('project-planning'), 'دليل تجهيز المشروع'); ?>
        <ol class="rd-steps" role="list" aria-label="مراحل تجهيز المشروع">
            <li><h3>شارك تفاصيل المساحة</h3><p>أرسل نوع العمل والحي وصور المكان والمقاسات الأولية.</p></li>
            <li><h3>راجع المقاسات والخامات</h3><p>تُراجع حالة الأسطح وتُقارن العينات وتفاصيل التشطيب.</p></li>
            <li><h3>اعتمد نطاق التنفيذ</h3><p>وضّح بنود العرض، وما يدخل في التجهيز والتركيب، والمدة المتوقعة.</p></li>
            <li><h3>راجع التشطيب عند التسليم</h3><p>عاين الأعمال حسب المواصفات المتفق عليها وسجّل الملاحظات.</p></li>
        </ol>
    </section>

    <section class="rd-shell rd-section rd-request-section rd-home-request" id="request">
        <div>
            <span class="rd-gallery-kicker">خطوتك الأولى</span><h2>مساحتك القادمة تبدأ بفكرة</h2>
            <p>شارك المقاسات وحالة الموقع والخامات التي تفضلها، ثم أرفق صور المساحة في واتساب عند فتح المحادثة.</p>
            <?php rd_faq([
                'كيف يتحدد عرض السعر؟' => 'يُراجع المقاس الفعلي وحالة الموقع والخامات ونطاق التجهيز والتوريد والتركيب لكل طلب.',
                'متى أقدر أعتمد التشطيب؟' => 'بعد مقارنة عينات الخامات والتشطيبات في الإضاءة الفعلية للمكان.',
            ]); ?>
        </div>
        <?php rd_request_form('', true); ?>
    </section>
<a class="rd-mobile-quote rd-button rd-button-solid" data-mobile-quote aria-label="الانتقال إلى نموذج طلب عرض السعر" href="#quick-quote" hidden>اطلب عرض سعر <span aria-hidden="true">←</span></a>
</main>
<?php get_footer(); ?>
