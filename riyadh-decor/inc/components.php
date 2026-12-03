<?php
defined('ABSPATH') || exit;

function rd_media_filename($key) {
    return str_ends_with($key, '.jpg') ? $key : $key . '.webp';
}

function rd_hero_desktop_file() {
    static $filename = null;
    return $filename ??= is_file(get_theme_file_path('assets/majlis-desktop-opt.webp')) ? 'majlis-desktop-opt.webp' : 'majlis.webp';
}

function rd_image($key, $attributes = []) {
    $media = rd_media();
    $photo = rd_gallery_media()[$key] ?? null;
    if (!isset($media[$key]) && !$photo) {
        return;
    }
    $attributes += ['alt' => $photo[0] ?? $media[$key], 'loading' => 'lazy', 'decoding' => 'async', 'fetchpriority' => 'auto'];
    if (!in_array($attributes['loading'], ['lazy','eager'], true)) $attributes['loading'] = 'lazy';
    if (!in_array($attributes['decoding'], ['async','sync','auto'], true)) $attributes['decoding'] = 'async';
    if (!in_array($attributes['fetchpriority'], ['high','low','auto'], true)) $attributes['fetchpriority'] = 'auto';
    if ($attributes['loading'] === 'lazy') $attributes['fetchpriority'] = 'low';
    $dimensions = ['majlis' => [1440, 960], 'painting-service' => [864, 576], 'finishing-renovation-cover' => [480, 360], 'suspended-ceilings-cover' => [480, 653]];
    [$width, $height] = $photo ? [$photo[1], $photo[2]] : ($dimensions[$key] ?? [504, 504]);
    $variant = $photo && $width > 480 ? 'gallery-optimized/' . substr($key, 0, -4) . '-480.webp' : '';
    $hero = $key === 'majlis' && ($attributes['class'] ?? '') === 'rd-hero-image';
    $desktop = $hero ? rd_hero_desktop_file() : 'majlis.webp';
    printf('<img src="%s" width="%d" height="%d"', esc_url(rd_asset($hero ? $desktop : rd_media_filename($key))), $width, $height);
    if ($key === 'majlis') {
        if ($hero) {
            printf(' srcset="%s 768w, %s %dw" sizes="100vw"', esc_url(rd_asset('majlis-sm.webp')), esc_url(rd_asset($desktop)), $desktop === 'majlis-desktop-opt.webp' ? 1280 : 1440);
        } else {
            printf(' srcset="%s 768w, %s 1440w" sizes="%s"', esc_url(rd_asset('majlis-sm.webp')), esc_url(rd_asset('majlis.webp')), esc_attr($attributes['sizes'] ?? '(max-width: 740px) 95vw, 50vw'));
        }
    }
    if ($variant && is_file(get_theme_file_path('assets/' . $variant))) {
        printf(' srcset="%s 480w, %s %dw" sizes="%s"', esc_url(rd_asset($variant)), esc_url(rd_asset($key)), $width, esc_attr($attributes['sizes'] ?? '(max-width: 740px) 46vw, (max-width: 1000px) 31vw, 300px'));
    }
    foreach (['alt','loading','decoding','fetchpriority','class'] as $attribute) {
        if (isset($attributes[$attribute])) {
            printf(' %s="%s"', $attribute, esc_attr($attributes[$attribute]));
        }
    }
    echo '>';
}

function rd_breadcrumb($label, $parent = '', $parent_label = '') {
    ?>
    <nav class="rd-crumb" aria-label="مسار الصفحة">
        <a href="<?php echo esc_url(rd_url()); ?>">الرئيسية</a>
        <?php if ($parent): ?>
            <span aria-hidden="true">/</span><a href="<?php echo esc_url(rd_url($parent)); ?>"><?php echo esc_html($parent_label); ?></a>
        <?php endif; ?>
        <span aria-hidden="true">/</span><span aria-current="page"><?php echo esc_html($label); ?></span>
    </nav>
    <?php
}

function rd_page_top($title, $intro = '', $parent = '', $parent_label = '') {
    ?>
    <section class="rd-page-top">
        <div class="rd-shell">
            <?php rd_breadcrumb($title, $parent, $parent_label); ?>
            <h1><?php echo esc_html($title); ?></h1>
            <?php if ($intro): ?><p><?php echo esc_html($intro); ?></p><?php endif; ?>
        </div>
    </section>
    <?php
}

function rd_heading($title, $intro = '', $link = '', $label = '') {
    ?>
    <div class="rd-section-head">
        <div>
            <h2><?php echo esc_html($title); ?></h2>
            <?php if ($intro): ?><p><?php echo esc_html($intro); ?></p><?php endif; ?>
        </div>
        <?php if ($link): ?><a class="rd-button rd-button-line" href="<?php echo esc_url($link); ?>"><?php echo esc_html($label); ?></a><?php endif; ?>
    </div>
    <?php
}

/** Shared two-line description for compact cards. */
function rd_card_description($text) {
    $text = trim(wp_strip_all_tags((string) $text));
    if ($text !== '') echo '<span class="rd-card-description">' . esc_html($text) . '</span>';
}

function rd_service_card_badge($slug) {
    static $labels = null;
    if ($labels === null) {
        $labels = [];
        foreach (rd_service_groups() as [$label, $services]) {
            foreach ($services as $service) $labels[$service] = $label;
        }
    }
    if (isset($labels[$slug])) {
        printf('<span class="rd-card-badge">%s</span>', esc_html($labels[$slug]));
    }
}

function rd_service_cards($services, $section = 'services', $compact = false, $grouped = false) {
    $is_gallery = $section === 'gallery';
    $link_label = $is_gallery ? 'عرض الصور' : 'تفاصيل الخدمة';
    $group_labels = [];
    $service_groups = [];
    foreach (rd_service_groups() as $group => [$label, $slugs]) {
        $matching = array_intersect($slugs, array_keys($services));
        if (!$matching) continue;
        $group_labels[$group] = $label;
        foreach ($matching as $slug) {
            $service_groups[$slug] = $group;
        }
    }
    $grid_id = wp_unique_id('rd-service-grid-');
    $total = count($services);
    ?>
    <div data-service-list>
    <?php if ($total > 1 && !$compact): ?>
        <div class="rd-service-filters" data-service-filters hidden>
            <label class="rd-service-search">
                <span><?php echo $is_gallery ? 'ابحث في المعرض' : 'ابحث عن خدمة'; ?></span>
                <input type="search" data-service-search autocomplete="off" aria-controls="<?php echo esc_attr($grid_id); ?>" placeholder="مثل باركيه أو مرايا">
            </label>
            <button class="rd-filter-clear" type="button" data-service-clear hidden>مسح البحث والفلاتر</button>
            <div class="rd-service-groups" role="group" aria-label="تصفية حسب نوع العمل">
                <?php foreach (['all' => 'الكل'] + $group_labels as $group => $label): ?>
                    <button type="button" data-service-group="<?php echo esc_attr($group); ?>" aria-pressed="<?php echo $group === 'all' ? 'true' : 'false'; ?>" aria-controls="<?php echo esc_attr($grid_id); ?>"><?php echo esc_html($label); ?></button>
                <?php endforeach; ?>
            </div>
            <p class="rd-service-count" role="status" data-service-status><?php echo esc_html(sprintf('عدد النتائج: %s', number_format_i18n($total))); ?></p>
        </div>
    <?php endif; ?>
    <div id="<?php echo esc_attr($grid_id); ?>" class="rd-cards rd-service-card-grid<?php echo $total === 1 ? ' rd-service-card-single' : ''; ?>">
        <?php foreach ($services as $slug => $service): ?>
            <?php $url = rd_url($section . '/' . $slug); ?>
            <article class="rd-card" data-service-card="<?php echo esc_attr($service_groups[$slug] ?? ''); ?>" data-service-name="<?php echo esc_attr($service['name'] . ' ' . $service['short']); ?>">
                <a class="rd-card-media" aria-label="<?php echo esc_attr($service['short']); ?>" href="<?php echo esc_url($url); ?>"><?php rd_image($service['image'], $compact ? ['alt' => '', 'sizes' => '(max-width: 639px) 46vw, (max-width: 1199px) 30vw, 400px'] : ['alt' => '']); ?></a>
                <div class="rd-card-body">
                    <?php rd_service_card_badge($slug); ?>
                    <h3><a href="<?php echo esc_url($url); ?>"><?php echo esc_html($service['card_title'] ?? $service['name']); ?></a></h3>
                    <?php rd_card_description($service['intro']); ?>
                    
                    
                    <div class="rd-card-actions rd-icon-actions" role="group" aria-label="إجراءات الخدمة">
                        <a class="rd-text-link" href="<?php echo esc_url($url); ?>" title="<?php echo esc_attr($link_label); ?>" aria-label="<?php echo esc_attr($link_label . ': ' . $service['short']); ?>"><?php echo esc_html($link_label); ?></a>
                        <?php if (!$is_gallery): ?><a class="rd-card-quote" href="<?php echo esc_url(add_query_arg('service', $slug, rd_url('contact'))); ?>" title="طلب سعر" aria-label="<?php echo esc_attr('طلب سعر: ' . $service['short']); ?>">طلب سعر</a><?php endif; ?>
                    </div>
                </div>
            </article>
        <?php endforeach; ?>
    </div>
    <?php if ($total > 1 && !$compact): ?>
        <div class="rd-service-empty" data-service-empty hidden>
            <p>لا توجد نتائج مطابقة.</p>
            <button class="rd-button rd-button-line" type="button" data-service-reset>عرض الكل</button>
        </div>
    <?php endif; ?>
    </div>
    <?php
}

/* Tags are derived only from explicit existing captions, not inferred image attributes. */
function rd_design_tags_v33($caption){
    $groups=['space'=>['مجلس'=>['مجلس','مجالس'],'غرفة نوم'=>['سرير','نوم'],'مدخل'=>['مدخل','ممر'],'صالة'=>['صالة','معيشة'],'خارجي'=>['خارجي','حوش','سطح','حديقة']], 'material'=>['خشب'=>['خشب','بلوط'],'زجاج'=>['زجاج','مرآة','مرايا'],'حجر'=>['حجر','رخام'],'قماش'=>['قماش','تنجيد','منجد','مبطن'],'معدن'=>['معدن','حديد','ألمنيوم'],'جبس'=>['جبس'],'فينيل'=>['فينيل']], 'style'=>['مودرن'=>['مودرن','حديث','معاصر'],'كلاسيك'=>['كلاسيك'],'هندسي'=>['هندسي'],'عضوي'=>['عضوي']], 'color'=>['أبيض'=>['أبيض','بيضاء'],'بيج'=>['بيج','رملي'],'بني'=>['بني','بنية'],'أسود'=>['أسود','سوداء'],'ذهبي'=>['ذهبي','ذهبية'],'رمادي'=>['رمادي','رمادية'],'أخضر'=>['أخضر','خضراء'],'برونزي'=>['برونزي','برونزية']]];
    $tags=[];foreach($groups as $group=>$values){$tags[$group]=[];foreach($values as $label=>$words){foreach($words as $word){if(mb_strpos($caption,$word)!==false){$tags[$group][]=$label;break;}}}}return $tags;
}
function rd_image_gallery($keys, $specialty = '') {
    $service = rd_services()[$specialty] ?? null;
    $media = rd_media() + array_map(static fn($photo) => $photo[0], rd_gallery_media());
    ?>
    <div class="rd-gallery-tools rd-gallery-tools-v33" data-gallery-tools hidden><label>ابحث في تفاصيل الصور أو المرجع<input type="search" data-gallery-search placeholder="مثل إضاءة أو خشب"></label><?php $options=[];foreach($keys as $key){foreach(rd_design_tags_v33($media[$key]) as $group=>$tags){foreach($tags as $tag)$options[$group][$tag]=true;}}foreach(['space'=>'المساحة','material'=>'الخامة','style'=>'النمط','color'=>'اللون'] as $group=>$label): ?><label><?php echo esc_html($label); ?><select data-gallery-filter="<?php echo esc_attr($group); ?>"><option value="">الكل</option><?php foreach(array_keys($options[$group]??[]) as $tag): ?><option><?php echo esc_html($tag); ?></option><?php endforeach; ?></select></label><?php endforeach; ?><button type="button" class="rd-button rd-button-line" data-gallery-clear>عرض الكل</button><p role="status" data-gallery-results></p></div>
    <p class="rd-gallery-count"><?php echo esc_html(number_format_i18n(count($keys))); ?> صورة · اضغط على أي صورة لتكبيرها</p><p class="rd-gallery-empty" data-gallery-empty hidden role="status">لا توجد صور مطابقة. غيّر عبارة البحث أو اختر عرض الكل.</p>
    <div class="rd-photo-grid" data-gallery>
        <?php foreach ($keys as $key): ?>
            <figure class="rd-photo rd-photo-v33" id="<?php echo esc_attr('design-' . sanitize_title($key)); ?>" data-design-tags="<?php echo esc_attr(wp_json_encode(rd_design_tags_v33($media[$key]),JSON_UNESCAPED_UNICODE)); ?>">
                <a href="<?php echo esc_url(rd_asset(rd_media_filename($key))); ?>" data-gallery-image aria-label="<?php echo esc_attr('تكبير الصورة: ' . $media[$key]); ?>" data-caption="<?php echo esc_attr($media[$key]); ?>" data-inquiry="<?php echo esc_url(rd_wa('السلام عليكم، عندي استفسار عن تصميم: ' . $media[$key] . ($service ? ' — ' . $service['name'] : '') . ' (' . $key . ')')); ?>"><?php rd_image($key); ?><span class="rd-photo-zoom" aria-hidden="true">تكبير</span></a>
                <figcaption>
                    <?php rd_service_card_badge($specialty); ?>
                    <div class="rd-photo-caption" title="<?php echo esc_attr($media[$key]); ?>"><?php echo esc_html($media[$key]); ?></div>
                    <?php rd_card_description($service['intro'] ?? 'اطّلع على تفاصيل التصميم واستفسر عن الخيارات المناسبة لمشروعك.'); ?><small class="rd-design-reference screen-reader-text">مرجع التصميم: <bdi><?php echo esc_html($key); ?></bdi></small>
                    <div class="rd-photo-actions rd-icon-actions" role="group" aria-label="إجراءات التصميم">
                    <?php if($service): ?><a class="rd-card-quote" title="طلب سعر التصميم" aria-label="طلب سعر هذا التصميم" href="<?php echo esc_url(add_query_arg(['service'=>$specialty,'design'=>$key],rd_url('contact'))); ?>">طلب سعر</a>
                    <button type="button" class="rd-favorite-button" data-favorite hidden aria-pressed="false" title="حفظ التصميم" aria-label="حفظ التصميم" data-service="<?php echo esc_attr($specialty); ?>" data-design="<?php echo esc_attr($key); ?>">حفظ</button><?php else: ?><a href="<?php echo esc_url(rd_wa('السلام عليكم، عندي استفسار عن تصميم: ' . $media[$key] . ' (' . $key . ')')); ?>" aria-label="استفسار عن التصميم" rel="noopener" target="_blank">استفسار</a><?php endif; ?>
                    </div><span class="rd-share-status" role="status"></span>
                </figcaption>
            </figure>
        <?php endforeach; ?>
    </div>
    <?php
}

function rd_guide_cards($query) {
    while ($query->have_posts()) {
        $query->the_post();
        $slug = rd_service_for_post(get_the_ID());
        $service = rd_services()[$slug] ?? null;
        ?>
        <article class="rd-card rd-article-card">
            <a class="rd-card-media" aria-label="<?php echo esc_attr(get_the_title()); ?>" href="<?php the_permalink(); ?>">
                <?php if (has_post_thumbnail()) { the_post_thumbnail('medium_large', ['loading' => 'lazy', 'alt' => '']); } else { rd_image($service['image'] ?? 'majlis', ['alt' => '']); } ?>
            </a>
            <div class="rd-card-body">
                <?php rd_service_card_badge($slug); ?>
                <h3><a href="<?php the_permalink(); ?>"><?php the_title(); ?></a></h3>
                <?php rd_card_description(get_the_excerpt()); ?>
                <div class="rd-icon-actions" role="group" aria-label="إجراءات المقال"><a href="<?php the_permalink(); ?>" title="عرض المقال" aria-label="<?php echo esc_attr('عرض المقال: ' . get_the_title()); ?>">قراءة المقال</a></div>
            </div>
        </article>
        <?php
    }
    wp_reset_postdata();
}

function rd_faq($items) {
    ?>
    <div class="rd-faq">
        <?php foreach ($items as $question => $answer): ?>
            <details><summary><?php echo esc_html($question); ?></summary><p><?php echo esc_html($answer); ?></p></details>
        <?php endforeach; ?>
    </div>
    <?php
}

function rd_request_form($selected = '', $compact = false) {
    ?>
    <?php $services = rd_services(); ?>
    <form class="rd-form rd-quote-v13 rd-quote-v37<?php echo $compact ? ' rd-quote-compact-rc107' : ''; ?>" method="post" data-request data-whatsapp="<?php echo esc_url(rd_wa()); ?>">
        <div class="rd-form-intro"><h3>تفاصيل طلب عرض السعر</h3><p>١. أدخل التفاصيل · ٢. راجع الرسالة · ٣. أرسلها عبر واتساب</p></div>
        <div class="rd-quote-progress-v37" aria-label="مراحل الطلب"><span data-quote-progress="1" aria-current="step">1 · بيانات المشروع</span><span data-quote-progress="2">2 · نطاق العمل</span><span data-quote-progress="3">3 · مراجعة الطلب</span></div><fieldset data-request-fields disabled><section class="rd-quote-step-v37" data-quote-step="1"><h4>بيانات المشروع والتواصل</h4><label>نوع الطلب<select name="request_type"><option value="quote">طلب عرض سعر</option><option value="visit">طلب موعد معاينة (غير مؤكد)</option></select></label>
        <div class="rd-form-row">
            <label>الاسم<input required name="customer" autocomplete="name" maxlength="90" placeholder="اسمك"></label>
            <label>الحي أو المنطقة<input required name="area" autocomplete="address-level3" maxlength="100" placeholder="مثلاً: حي الياسمين"></label>
        </div>
        <?php if($compact): ?><details class="rd-quote-optional-rc107"><summary>نوع العقار وتفضيلات التواصل (اختياري)</summary><?php endif; ?><label>نوع العقار<select name="property_type"><option value="">غير محدد</option><?php foreach(rd_library_content() as $key=>$item):if($item['parent']!=='property-types')continue;?><option><?php echo esc_html($item['title']); ?></option><?php endforeach;?></select></label><div class="rd-form-row"><label>وقت التواصل المفضل<select name="contact_time"><option value="">أي وقت</option><option>صباحًا</option><option>ظهرًا</option><option>مساءً</option></select></label><label>تاريخ المعاينة المفضل (اختياري)<input type="date" name="visit_date"></label></div><p class="rd-quote-note-v37">موعد المعاينة المطلوب يخضع للتأكيد المباشر، ولا يمثل حجزًا مؤكدًا.</p><?php if($compact): ?></details><?php endif; ?></section><section class="rd-quote-step-v37" data-quote-step="2"><h4>الخدمات ونطاق العمل</h4>
        <label>نوع الخدمة
            <select required name="service">
                <?php if (count($services) > 1): ?><option value="">اختر الخدمة</option><?php endif; ?>
                <?php foreach ($services as $slug => $service): ?>
                    <option value="<?php echo esc_attr($service['name']); ?>" data-service-key="<?php echo esc_attr($slug); ?>" <?php selected($selected, $slug); ?>><?php echo esc_html($service['name']); ?></option>
                <?php endforeach; ?>
            </select>
        </label>
        <details class="rd-extra-services"><summary>إضافة خدمات أخرى (اختياري)</summary><div class="rd-extra-options"><?php foreach($services as $key=>$item): ?><label><input type="checkbox" name="extra_service" value="<?php echo esc_attr($item['name']); ?>"><?php echo esc_html($item['short']); ?></label><?php endforeach; ?></div></details><div data-quote-designs hidden><h3>التصاميم المختارة</h3><div data-quote-design-list></div></div>
        <?php if($compact): ?><details class="rd-quote-optional-rc107"><summary>حالة الموقع والمرحلة والميزانية (اختياري)</summary><?php endif; ?><div class="rd-form-row"><label>حالة الموقع (اختياري)<select name="site_state"><option value="">اختر الحالة</option><option>موقع جديد</option><option>تجديد موقع قائم</option><option>ترميم أو إصلاح</option></select></label><label>مرحلة المشروع (اختياري)<select name="stage"><option value="">اختر المرحلة</option><option>أقارن التصاميم</option><option>أجهز المقاسات</option><option>جاهز لمناقشة التنفيذ</option></select></label></div>
        <label>نطاق الميزانية الاختياري<select name="budget"><option value="">أفضل عدم التحديد</option><option>أقل من 5,000 ريال</option><option>5,000 – 15,000 ريال</option><option>15,000 – 30,000 ريال</option><option>أكثر من 30,000 ريال</option><option>بحاجة إلى تقدير</option></select></label><?php if($compact): ?></details><?php endif; ?><label>تفاصيل المشروع والمقاسات
            <textarea name="details" required rows="4" maxlength="1000" placeholder="اذكر المساحة، المقاسات التقريبية، وحالة السطح أو الخامة المطلوبة"></textarea><small class="rd-details-count" data-details-count aria-live="off">0 / 1000</small>
        </label>
        </section></fieldset><?php if($compact): ?><details class="rd-quote-optional-rc107 rd-quote-draft-wrap-rc107"><summary>حفظ واستعادة مسودة الطلب (اختياري)</summary><?php endif; ?><div class="rd-quote-draft-v37"><label><input type="checkbox" data-quote-consent> أوافق على حفظ بيانات نطاق المشروع غير الشخصية في هذا المتصفح فقط.</label><p>لا يُحفظ الاسم أو الحي أو النص الحر أو موعد المعاينة؛ تبقى هذه المعلومات في النموذج حتى ترسلها بنفسك.</p><button type="button" data-quote-save>حفظ المسودة</button><button type="button" data-quote-restore>استعادة المسودة</button><button type="button" data-quote-clear>حذف المسودة</button><p role="status" data-quote-status></p></div><?php if($compact): ?></details><?php endif; ?>
        <p role="status" data-request-error hidden></p>
        <div class="rd-form-actions">
            <button class="rd-button rd-button-solid" type="submit" hidden>جهّز رسالة واتساب</button>
            <a href="<?php echo esc_url(rd_tel()); ?>">اتصال مباشر <bdi><?php echo esc_html(rd_phone()); ?></bdi></a>
            <noscript><a href="<?php echo esc_url(rd_wa()); ?>" rel="noopener" target="_blank">افتح واتساب لإرسال التفاصيل</a></noscript>
        </div>
        <div class="rd-review" hidden data-request-review>
            <h3>راجع طلبك قبل الإرسال</h3><p>لم يتم إرسال أي رسالة بعد.</p>
            <p class="rd-message" data-request-message></p>
            <a class="rd-button rd-button-green" data-request-send rel="noopener" target="_blank">فتح واتساب</a>
            <button class="rd-button rd-button-line" type="button" data-request-copy>نسخ الرسالة</button>
            <p role="status" data-request-copy-status></p>
            <button class="rd-button rd-button-line" type="button" data-request-edit>تعديل البيانات</button>
        </div>
    </form>
    <?php
}

function rd_end_cta($title = 'تبي تعرف وش يناسب مساحتك؟', $service = '') {
    $url = $service ? add_query_arg('service', $service, rd_url('contact')) : rd_url('contact');
    ?>
    <aside class="rd-cta">
        <div><h2><?php echo esc_html($title); ?></h2><p>شارك الحي والمقاسات وصور المساحة عشان نناقش نطاق العمل.</p></div>
        <a class="rd-button rd-button-solid" href="<?php echo esc_url($url); ?>">اطلب عرض سعر</a>
    </aside>
    <?php
}

function rd_service_actions($slug, $gallery = false) {
    $service = rd_services()[$slug] ?? null;
    if (!$service) return;
    $quote = add_query_arg('service', $slug, rd_url('contact'));
    ?>
    <div class="rd-detail-actions">
        <div><strong><?php echo esc_html($service['short']); ?></strong><small><?php echo esc_html(number_format_i18n(count($service['portfolio'] ?? []))); ?> نموذج تصميم</small></div>
        <div class="rd-actions">
            <a class="rd-button rd-button-solid" href="<?php echo esc_url($quote); ?>">اطلب عرض سعر</a>
            <a class="rd-button rd-button-line" href="<?php echo esc_url(rd_url(($gallery ? 'services/' : 'gallery/') . $slug)); ?>"><?php echo $gallery ? 'تفاصيل الخدمة' : 'معرض التصاميم'; ?></a>
        </div>
    </div>
    <?php
}

function rd_related_services($slug, $section = 'services') {
    $services = rd_services();
    $related = [];
    $map = ['mirrors'=>['bedrooms','tv-walls','foam-trim'],'bedrooms'=>['wardrobes','mirrors','painting'],'tv-walls'=>['chipboard-decor','suspended-ceilings','flooring'],'foam-trim'=>['painting','wallpaper','mirrors'],'wood-partitions'=>['flooring','carved-wood','tempered-glass'],'suspended-ceilings'=>['painting','tv-walls','building-finishing'],'building-finishing'=>['painting','flooring','suspended-ceilings'],'carved-wood'=>['wood-partitions','painting','mirrors'],'soundproofing'=>['building-finishing','suspended-ceilings','wood-partitions'],'tempered-glass'=>['wood-partitions','rooftop-annexes','flooring'],'flooring'=>['painting','wardrobes','foam-trim'],'chipboard-decor'=>['tv-walls','wood-partitions','painting'],'rooftop-annexes'=>['tempered-glass','shades-and-screens','building-finishing'],'shades-and-screens'=>['rooftop-annexes','tempered-glass','building-finishing'],'wallpaper'=>['painting','foam-trim','bedrooms'],'wardrobes'=>['mirrors','bedrooms','flooring'],'painting'=>['foam-trim','wallpaper','building-finishing']];
    foreach ($map[$slug] ?? [] as $key) if (isset($services[$key])) $related[$key]=$services[$key];
    if (!$related) return;
    ?>
    <section class="rd-related-section" aria-label="خدمات مرتبطة">
        <?php rd_heading('خدمات تكمل مشروعك', '', rd_url($section), 'عرض الكل'); ?>
        <div class="rd-related-grid">
        <?php foreach ($related as $key => $item): ?>
            <a class="rd-related-tile" data-related-service="<?php echo esc_attr($key); ?>" href="<?php echo esc_url(rd_url($section . '/' . $key)); ?>">
                <?php rd_image($item['image'], ['alt' => '']); ?>
                <span class="rd-related-copy"><?php rd_service_card_badge($key); ?><strong><?php echo esc_html($item['short']); ?></strong><?php rd_card_description($item['intro']); ?><span class="rd-card-eye">عرض التفاصيل</span></span>
            </a>
        <?php endforeach; ?>
        </div>
    </section>
    <?php
}

/** Compact service links shared by secondary catalog cards. */
function rd_secondary_card_actions($key) {
    ?>
    <div class="rd-icon-actions" role="group" aria-label="إجراءات الخدمة">
        <a href="<?php echo esc_url(rd_url('services/'.$key)); ?>" title="تفاصيل الخدمة" aria-label="تفاصيل الخدمة">التفاصيل</a>
        <a href="<?php echo esc_url(rd_url('gallery/'.$key)); ?>" title="معرض الصور" aria-label="معرض الصور">عرض الصور</a>
    </div>
    <?php
}

/** Shared inline icon set; all names are controlled locally. */
function rd_icon($name) {
    $paths = [
        'menu' => '<path d="M4 6h16M4 12h16M4 18h16"/>',
        'phone' => '<path d="M22 16.9v3a2 2 0 0 1-2.2 2A18 18 0 0 1 3.1 5.2 2 2 0 0 1 5.1 3h3a2 2 0 0 1 2 1.7l.5 2.8a2 2 0 0 1-.6 1.8l-1.2 1.2a14 14 0 0 0 4.7 4.7l1.2-1.2a2 2 0 0 1 1.8-.6l2.8.5a2 2 0 0 1 1.7 2z"/>',
        'message' => '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3H13a8.5 8.5 0 0 1 8 8z"/>',
        'zoom' => '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5M10.5 7v7M7 10.5h7"/>',
        'image' => '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-5 4 4 4-5 5 6"/>',
        'eye' => '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
        'quote' => '<path d="M6 3h9l3 3v15H6zM14 3v5h4M9 12h6M9 16h6"/>',
        'heart' => '<path d="M20.8 8.4c0 4.1-8.8 9.8-8.8 9.8s-8.8-5.7-8.8-9.8a4.5 4.5 0 0 1 8.8-1.3 4.5 4.5 0 0 1 8.8 1.3z"/>',
        'share' => '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/>',
    ];
    if (!isset($paths[$name])) return;
    echo '<svg class="rd-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" focusable="false">' . $paths[$name] . '</svg>';
}

/* V3.6: existing editorial route, bounded local project workspace. */
function rd_project_workspace_v36(){
    $services=rd_services();
    $units=['mirrors'=>'area','bedrooms'=>'area','tv-walls'=>'area','foam-trim'=>'linear','wood-partitions'=>'area','suspended-ceilings'=>'area','building-finishing'=>'area','carved-wood'=>'area','soundproofing'=>'area','tempered-glass'=>'area','flooring'=>'area','chipboard-decor'=>'area','rooftop-annexes'=>'area','shades-and-screens'=>'area','wallpaper'=>'area','wardrobes'=>'linear','painting'=>'area'];
    ?>
    <section id="project-workspace" class="rd-project-workspace-v36" data-project-workspace>
    <div class="rd-project-hero-v36"><span class="rd-kicker">أدوات ديكورات الرياض</span><h2>جهّز ملف مشروعك</h2><p>حدد احتياجات المساحة والخامات والتصاميم والكميات التقريبية قبل طلب العرض. لا يُرسل شيء تلقائيًا.</p></div>
    <form data-project-form>
    <fieldset><legend>01 · العقار والمساحات</legend>
    <label>اسم المشروع (دون بيانات شخصية)<input name="project_title" maxlength="80" placeholder="مثلاً: تطوير المجلس"></label>
    <label>نوع العقار<select name="property"><option value="">اختر العقار</option><?php foreach(rd_library_content() as $key=>$item):if($item['parent']!=='property-types')continue;?><option value="<?php echo esc_attr($key); ?>"><?php echo esc_html($item['title']); ?></option><?php endforeach;?></select></label>
    <div class="rd-project-choices-v36"><?php foreach(rd_room_catalog() as $key=>$item):?><label><input type="checkbox" name="rooms" value="<?php echo esc_attr($key); ?>"><?php echo esc_html($item['title']); ?></label><?php endforeach;?></div></fieldset>
    <fieldset><legend>02 · النمط والخامات والألوان</legend>
    <label>نمط التصميم<select name="style"><option value="">غير محدد</option><?php foreach(rd_library_content() as $key=>$item):if($item['parent']!=='design-styles')continue;?><option value="<?php echo esc_attr($key); ?>"><?php echo esc_html($item['title']); ?></option><?php endforeach;?></select></label>
    <div class="rd-project-choices-v36"><?php foreach(rd_material_catalog() as $key=>$item):?><label><input type="checkbox" name="materials" value="<?php echo esc_attr($key); ?>"><?php echo esc_html($item['title']); ?></label><?php endforeach;?></div>
    <div class="rd-project-colors-v36"><?php foreach(['#103E38','#E8DFD2','#FAF8F3'] as $i=>$color):?><label>اللون <?php echo esc_html($i+1); ?><input type="color" name="color<?php echo esc_attr($i); ?>" value="<?php echo esc_attr($color); ?>"></label><?php endforeach;?></div>
    <p>الألوان الرقمية للتنسيق الأولي فقط؛ اعتمد العينات الفعلية في إضاءة الموقع.</p></fieldset>
    <fieldset><legend>03 · مساعد اختيار الخدمات</legend><p data-project-recommendations role="status">اختر المساحات لتظهر اقتراحات الخدمات.</p><div class="rd-project-choices-v36"><?php foreach($services as $key=>$item):?><label><input type="checkbox" name="services" value="<?php echo esc_attr($key); ?>"><?php echo esc_html($item['short']); ?></label><?php endforeach;?></div></fieldset>
    <fieldset><legend>04 · كشف الكميات الأولي</legend><div class="rd-project-quantity-v36">
    <label>الخدمة<select data-project-quantity-service><?php foreach($services as $key=>$item):?><option value="<?php echo esc_attr($key); ?>" data-unit="<?php echo esc_attr($units[$key]); ?>"><?php echo esc_html($item['short']); ?></option><?php endforeach;?></select></label>
    <label>وحدة القياس<select data-project-unit><option value="area">متر مربع</option><option value="linear">متر طولي</option><option value="count">عدد وحدات</option></select></label>
    <label>الطول (م)<input type="number" min=".1" max="1000" step=".1" value="1" data-project-length></label><label>العرض أو الارتفاع (م)<input type="number" min=".1" max="1000" step=".1" value="1" data-project-width></label>
    <label>العدد<input type="number" min="1" max="100" step="1" value="1" data-project-count></label><label>الهدر (%)<input type="number" min="0" max="50" step="1" value="0" data-project-waste></label>
    <button type="button" class="rd-button rd-button-solid" data-project-add>إضافة بند</button></div><div data-project-quantities></div><p>الكميات هندسية تقريبية، لا تتضمن سعرًا أو مواصفة توريد نهائية. يمكن تعديل وحدة القياس وفق طريقة التعاقد.</p></fieldset>
    <fieldset><legend>05 · لوحة الأفكار والمقارنة</legend><p>أضف ما يصل إلى عشرة تصاميم محفوظة. <a href="<?php echo esc_url(rd_url('gallery')); ?>">تصفح المعارض</a></p><div class="rd-project-designs-v36" data-project-designs></div>
    <div hidden data-project-catalog><?php foreach($services as $key=>$item):foreach($item['portfolio'] as $photo):?><template data-project-photo="<?php echo esc_attr($key.':'.$photo); ?>"><?php rd_image($photo,['alt'=>'']); ?></template><?php endforeach;endforeach;?></div></fieldset>
    <fieldset><legend>06 · متطلبات المشروع وقائمة المراجعة</legend><label>ملاحظات عامة (دون أسماء أو أرقام اتصال)<textarea name="requirements" maxlength="600" rows="3"></textarea></label><div class="rd-project-choices-v36"><?php foreach(['measure'=>'رفع المقاسات','surface'=>'فحص السطح','samples'=>'اعتماد العينات','scope'=>'تحديد نطاق العرض','handover'=>'مراجعة الاستلام'] as $key=>$label):?><label><input type="checkbox" name="checks" value="<?php echo esc_attr($key); ?>"><?php echo esc_html($label); ?></label><?php endforeach;?></div></fieldset>
    <div class="rd-project-actions-v36"><button type="button" data-project-save>حفظ المسودة</button><button type="button" data-project-restore>استعادة المسودة</button><button type="button" data-project-clear>حذف المسودة</button><button type="button" data-project-share>نسخ الملخص</button><button type="button" data-project-print>طباعة / حفظ PDF</button><a class="rd-button rd-button-solid" href="<?php echo esc_url(rd_url('contact')); ?>" data-project-quote>متابعة طلب السعر</a></div>
    <p role="status" data-project-status>المسودة محفوظة على هذا الجهاز فقط عند اختيار الحفظ.</p></form><section class="rd-project-summary-v36" aria-label="ملخص المشروع"><h2>ملف المشروع الأولي</h2><pre data-project-summary></pre><div class="rd-project-print-designs-v36" data-project-print-designs></div></section>
    </section>
    <?php
}
