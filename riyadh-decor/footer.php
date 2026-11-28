<footer class="rd-footer rd-polished-footer rd-footer-v17">
    <div class="rd-shell rd-footer-lead rd-footer-v13"><div><h2>ابدأ بتفاصيل مساحتك</h2><p>تصفح التصاميم أو شاركنا متطلبات مشروعك في الرياض.</p></div><a class="rd-button rd-button-solid" href="<?php echo esc_url(rd_url('contact')); ?>">اطلب عرض سعر</a><a class="rd-button rd-button-light" href="<?php echo esc_url(rd_url('gallery')); ?>">استكشف المعرض</a></div>
    <div class="rd-shell rd-footer-grid">
        <div>
            <a class="rd-footer-brand" href="<?php echo esc_url(rd_url()); ?>"><img src="<?php echo esc_url(rd_logo_url()); ?>" alt="" width="68" height="68" loading="lazy" decoding="async"><strong>ديكورات الرياض</strong></a>
            <p>ديكور وتشطيبات داخلية وخارجية للمنازل والفلل في الرياض.</p>
        </div>
        <div>
            <h2>استكشف الديكور</h2><a href="<?php echo esc_url(rd_url('solutions')); ?>">حلول الديكور</a><a href="<?php echo esc_url(rd_url('project-guides')); ?>">أدلة تجهيز وتنفيذ المشاريع</a><a href="<?php echo esc_url(rd_url('property-types')); ?>">ديكور الفلل والشقق</a><a href="<?php echo esc_url(rd_url('spaces')); ?>">الديكور حسب المساحة</a><a href="<?php echo esc_url(rd_url('design-styles')); ?>">أنماط التصميم</a><a href="<?php echo esc_url(rd_url('material-library')); ?>">مكتبة الخامات</a>
            <a href="<?php echo esc_url(rd_url('services')); ?>">جميع الخدمات</a>
            <a href="<?php echo esc_url(rd_url('gallery')); ?>">معرض الأفكار</a>
            <a href="<?php echo esc_url(rd_url('project-planning')); ?>">تجهيز المشروع</a><a href="<?php echo esc_url(rd_url('faq')); ?>">الأسئلة الشائعة</a><a href="<?php echo esc_url(rd_url('guides')); ?>">الأدلة والمقالات</a>
        </div>
        <div>
            <h2>الأدلة والأدوات</h2><a href="<?php echo esc_url(rd_url('service-finder')); ?>">اختيار الخدمة</a><a href="<?php echo esc_url(rd_url('estimate')); ?>">تجهيز تقدير التكلفة</a><a href="<?php echo esc_url(rd_url('materials-colors')); ?>">الخامات والألوان</a><h2>خدمات مختارة</h2>
            <?php foreach (['mirrors','bedrooms','tv-walls','flooring','painting'] as $key): if (!isset(rd_services()[$key])) continue; ?>
                <a href="<?php echo esc_url(rd_url('services/' . $key)); ?>"><?php echo esc_html(rd_services()[$key]['short']); ?></a>
            <?php endforeach; ?>
        </div>
        <div>
            <h2>تواصل معنا</h2>
            <a href="<?php echo esc_url(rd_tel()); ?>"><bdi><?php echo esc_html(rd_phone()); ?></bdi></a>
            <a href="<?php echo esc_url(rd_wa()); ?>" rel="noopener" target="_blank">محادثة واتساب</a>
            <p><?php echo esc_html(get_theme_mod('rd_location', 'الرياض، السعودية')); ?></p>

        </div>
    </div>
    <div class="rd-shell rd-footer-bottom">
        <span>© <?php echo esc_html(wp_date('Y')); ?> ديكورات الرياض</span>
        <a href="<?php echo esc_url(rd_url('privacy-policy')); ?>">سياسة الخصوصية</a>
    </div>
</footer>
<div class="rd-float" aria-label="خيارات التواصل المباشر">
    <a href="<?php echo esc_url(rd_tel()); ?>"><?php rd_icon('phone'); ?> اتصال</a>
    <a href="<?php echo esc_url(rd_wa()); ?>" rel="noopener" target="_blank"><?php rd_icon('message'); ?> واتساب</a>
</div>
<nav class="rd-mobile-nav-v35" aria-label="التنقل السريع على الجوال" hidden>
<?php foreach([''=>['الرئيسية','M3 10L12 3l9 7v10h-6v-7H9v7H3z'],'services'=>['الخدمات','M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'],'gallery'=>['التصاميم','M3 3h18v18H3z M3 17l6-6 4 4 3-3 5 5'],'favorites'=>['المفضلة','M12 21 4 13C-3 5 7 0 12 7c5-7 15-2 8 6z'],'contact'=>['تواصل','M3 4h18v13H9l-6 4z']] as $key=>$item): ?><a href="<?php echo esc_url(rd_url($key)); ?>" data-mobile-route="<?php echo esc_attr($key); ?>"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="<?php echo esc_attr($item[1]); ?>"/></svg><span><?php echo esc_html($item[0]); ?></span><?php if($key==='favorites'): ?><span class="rd-mobile-count-v35" data-mobile-favorite-count hidden></span><?php endif; ?></a><?php endforeach; ?>
</nav>
<?php wp_footer(); ?>
</body>
</html>
