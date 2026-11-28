<?php get_header(); ?>
<main id="content" class="rd-article-v34">
    <?php while (have_posts()): the_post(); $service = rd_service_for_post(get_the_ID()); ?>
        <?php rd_page_top(get_the_title(), '', 'guides', 'الأدلة والمقالات'); ?>
        <article class="rd-shell rd-section rd-prose">
            <?php if (has_post_thumbnail()): ?><div class="rd-article-image"><?php the_post_thumbnail('large'); ?></div><?php elseif ($service && isset(rd_services()[$service])): ?><div class="rd-article-image"><?php rd_image(rd_services()[$service]['image']); ?></div><?php endif; ?>
            <div class="rd-article-topics"><?php foreach(get_the_category() as $term): if(!isset(rd_knowledge_topics()[$term->slug]))continue; ?><a href="<?php echo esc_url(get_category_link($term)); ?>"><?php echo esc_html($term->name); ?></a><?php endforeach; ?></div>
            <?php
            $content=apply_filters('the_content',get_the_content());
            $headings=[];$index=0;
            $content=preg_replace_callback('/<h2([^>]*)>(.*?)<\/h2>/su',static function($match)use(&$headings,&$index){$id='article-section-'.(++$index);$headings[$id]=wp_strip_all_tags($match[2]);$attrs=preg_replace('/\s+id=(["\']).*?\1/u','',$match[1]);return '<h2'.$attrs.' id="'.esc_attr($id).'">'.$match[2].'</h2>';},$content);
            ?>
            <?php if($headings): ?><nav class="rd-article-toc-v34" aria-label="فهرس المقال"><strong>محتويات المقال</strong><ol><?php foreach($headings as $id=>$label): ?><li><a href="#<?php echo esc_attr($id); ?>"><?php echo esc_html($label); ?></a></li><?php endforeach; ?><li><a href="#article-next">خطوتك التالية</a></li></ol></nav><?php endif; ?>
            <div class="rd-article-body-v34"><?php echo $content; // WordPress-filtered post content. ?></div>
            <?php if($service && isset(rd_service_commercial_v32()[$service])): $review=rd_service_commercial_v32()[$service]; ?><aside id="article-next" class="rd-article-next-v34"><h2>خطوتك التالية</h2><p><?php echo esc_html($review[1]); ?>.</p><h3><?php echo esc_html($review[3]); ?></h3><p><?php echo esc_html($review[4]); ?></p><a href="<?php echo esc_url(add_query_arg('service',$service,rd_url('estimate'))); ?>">جهّز المقاسات ←</a></aside><?php else: ?><div id="article-next"></div><?php endif; ?>
            <?php $guide=get_post_meta(get_the_ID(),'_rd_knowledge_guide',true); if($guide && isset(rd_sections()[$guide])): ?><aside class="rd-article-guide"><h2>دليل مرتبط بهذا الموضوع</h2><a href="<?php echo esc_url(rd_url($guide)); ?>"><?php echo esc_html(rd_sections()[$guide]); ?> ←</a></aside><?php endif; ?>
            <?php if ($service): ?><aside class="rd-blog-feature"><div><h2>حوّل الفكرة إلى طلب واضح</h2><p>تصفح التصاميم ثم شارك المقاسات والخامة التي تناسب مشروعك.</p><a class="rd-button rd-button-green" href="<?php echo esc_url(rd_url('gallery/'.$service)); ?>">استكشف المعرض</a></div></aside><?php endif; ?>
            <?php if ($service): ?>
                <div class="rd-related">
                    <a href="<?php echo esc_url(rd_url('services/' . $service)); ?>">تفاصيل الخدمة</a>
                    <a href="<?php echo esc_url(rd_url('gallery/' . $service)); ?>">معرض الأفكار</a>
                    <a href="<?php echo esc_url(rd_category_link($service)); ?>">مقالات التخصص</a>
                </div>
            <?php endif; ?>
            <?php rd_end_cta('تحتاج تقييمًا لمساحتك؟', $service); ?>
        </article>
    <?php endwhile; ?>
</main>
<?php get_footer(); ?>
