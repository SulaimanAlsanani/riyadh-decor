<?php
/** Original starter content. Each specialty has its own service, gallery and article category. */
defined('ABSPATH') || exit;

require_once __DIR__ . '/service-catalog.php';
require_once __DIR__ . '/service-advice.php';
require_once __DIR__ . '/editorial.php';
require_once __DIR__ . '/spaces.php';
require_once __DIR__ . '/library.php';
require_once __DIR__ . '/service-faq-extra.php';
require_once __DIR__ . '/service-specifications.php';
require_once __DIR__ . '/knowledge.php';

function rd_services() {
    return [
        'mirrors' => [
            'name' => 'تفصيل عادي ومعتّقة', 'short' => 'المرايا', 'image' => 'mirror-backlit-organic.jpg',
            'portfolio' => array_keys(rd_mirror_media()),
            'gallery_title' => 'صور المرايا العادية والمعتّقة',
            'alt' => 'مرايا مفصّلة بأشكال عضوية وإضاءة خلفية دافئة',
            'intro' => 'تفصيل مرايا عادية ومعتّقة حسب المقاس للجدران والمداخل.',
            'choices' => ['مرايا صافية أو معتّقة بتأثير ذهبي أو برونزي', 'ألواح طولية وتقسيمات هندسية وأشكال عضوية', 'إضاءة خلفية لبعض التصاميم حسب تجهيز الموقع'],
            'checks' => ['أرسل صورة الجدار مع عرضه وارتفاعه.', 'حدّد مواقع المقابس ونقاط الإضاءة.', 'اختر شكل حواف المرآة والتقسيم الذي يناسب المساحة.'],
            'price' => 'تتأثر التكلفة بمقاس المرآة ونوع الزجاج والتقسيمات وطريقة التثبيت وتجهيزات الإضاءة.',
            'faq' => ['ما الفرق بين المرايا العادية والمعتّقة؟' => 'تعطي المرآة العادية انعكاسًا واضحًا، بينما تضيف المعتّقة أثرًا لونيًا أو نقشًا يختلف حسب التشطيب.'],
            'guides' => [],
        ],
        'bedrooms' => [
            'name' => 'ديكور خلف السرير', 'short' => 'خلفيات السرير', 'image' => 'bedroom-cream-upholstery.jpg',
            'portfolio' => array_keys(rd_bedroom_media()),
            'gallery_title' => 'صور ديكور خلف السرير',
            'alt' => 'ديكور خلف السرير بألواح منجّدة كريمية ومرايا جانبية وإضاءة رأسية',
            'intro' => 'ديكور للجدار خلف السرير حسب مقاس الغرفة، بخيارات تشمل ألواح الجدران والتنجيد والشرائح الخشبية والإضاءة المخفية.',
            'choices' => ['ألواح جدارية سادة أو بتقسيمات طولية وهندسية', 'خلفيات منجّدة أو شرائح خشبية مع مرايا جانبية', 'إضاءة مخفية أو جانبية بحسب التصميم وتجهيز الغرفة'],
            'checks' => ['أرسل صورة الجدار وعرضه وارتفاعه.', 'حدّد عرض السرير ومواقع المقابس ونقاط الإضاءة.', 'أرسل صورة التصميم الذي تفضّله من المعرض.'],
            'price' => 'تتأثر التكلفة بمقاس الجدار والخامات المختارة وتفاصيل التقسيم والتنجيد وتجهيزات الإضاءة.',
            'faq' => [
                'هل يُفصّل الديكور حسب مقاس الجدار؟' => 'يُوزّع التصميم بحسب مقاس الجدار وعرض السرير والمساحة المتاحة للطاولات الجانبية.',
                'هل يمكن إضافة إضاءة مخفية؟' => 'يمكن إدراجها ضمن التصميم بعد تحديد أماكن التغذية الكهربائية وطريقة تثبيت الألواح.',
            ],
            'guides' => [],
        ],
        'tv-walls' => [
            'name' => 'ديكورات خلفية التلفزيون',
            'short' => 'خلفيات التلفزيون',
            'image' => 'tv-wall-backlit-wood.jpg',
            'portfolio' => array_keys(rd_tv_wall_media()),
            'gallery_title' => 'صور ديكورات خلفية التلفزيون',
            'alt' => 'شاشة تلفزيون على ألواح خشبية بإضاءة مخفية ووحدة تخزين معلّقة',
            'intro' => 'تصميم خلفية التلفزيون حسب مقاس الشاشة والجدار، بخيارات تشمل الألواح الخشبية والكسوات الحجرية والرفوف والإضاءة المخفية.',
            'choices' => [
                'خلفيات خشبية أو حجرية أو بألواح سادة',
                'شاشة معلّقة على الخلفية أو داخل تجويف بمقاسها',
                'رفوف جانبية ووحدات تخزين سفلية وإضاءة مخفية حسب التصميم',
            ],
            'checks' => [
                'أرسل صورة الجدار مع عرضه وارتفاعه.',
                'حدّد مقاس الشاشة وأماكن المقابس ومخارج الأسلاك.',
                'اذكر الأجهزة التي تحتاج إلى مكان في الوحدة، مثل السماعات أو جهاز الألعاب.',
            ],
            'price' => 'تتأثر التكلفة بمساحة الخلفية والخامات المختارة وتفاصيل الرفوف والتخزين والإضاءة.',
            'faq' => [
                'هل يمكن إخفاء أسلاك التلفزيون؟' => 'يمكن تخصيص مسار للأسلاك ضمن التصميم مع إبقاء المقابس في مكان يسهل الوصول إليه.',
                'هل يناسب الديكور شاشتي الحالية؟' => 'يُراجع مقاس الشاشة ومكان الحامل لتحديد التقسيم المناسب قبل التنفيذ.',
            ],
            'guides' => [],
        ],
    ] + rd_additional_services();
}

function rd_service_groups() {
    return [
        'decor' => ['الديكور الداخلي', ['mirrors', 'bedrooms', 'tv-walls', 'foam-trim', 'chipboard-decor', 'wallpaper']],
        'wood-glass' => ['الأخشاب والزجاج', ['wood-partitions', 'carved-wood', 'tempered-glass', 'wardrobes']],
        'finishing' => ['التشطيبات والترميم', ['suspended-ceilings', 'building-finishing', 'flooring', 'painting', 'soundproofing']],
        'outdoor' => ['الأعمال الخارجية', ['rooftop-annexes', 'shades-and-screens']],
    ];
}

function rd_mirror_media() {
    return [
        'mirror-bronze-door.jpg' => ['مرايا برونزية بألواح طولية وباب مدمج', 736, 920],
        'mirror-antiqued-panels.jpg' => ['مرايا معتّقة ذهبية بألواح طولية', 720, 1080],
        'mirror-corner-panels.jpg' => ['مرايا برونزية تغطّي زاوية وأبواب خزائن', 735, 960],
        'mirror-living-room-grid.jpg' => ['جدار مرايا برونزية بتقسيمات مستطيلة', 736, 1349],
        'mirror-backlit-black-frame.jpg' => ['مرآة بإطار أسود وإضاءة خلفية', 736, 981],
        'mirror-black-frame.jpg' => ['مرآة جدارية بتقسيمات سوداء', 736, 981],
        'mirror-bronze-tiles.jpg' => ['جدار بلاطات مرايا برونزية', 736, 920],
        'mirror-backlit-organic.jpg' => ['مرايا بأشكال عضوية مع إضاءة خلفية', 736, 1104],
        'mirror-diagonal-wall.jpg' => ['جدار مرايا بخطوط هندسية مائلة', 736, 981],
        'mirror-sculpted-pieces.jpg' => ['قطع مرايا غير منتظمة بحواف منحنية', 736, 736],
    ];
}

function rd_bedroom_media() {
    return [
        'bedroom-backlit-panels.jpg' => ['ألواح جدارية هادئة مع شريط خشبي وإضاءة مخفية', 735, 812],
        'bedroom-botanical-wall.jpg' => ['جدار بنقشة نباتية مع مرآة دائرية مضاءة', 736, 736],
        'bedroom-upholstery-and-slats.jpg' => ['خلفية منجّدة مع شرائح خشبية ومرايا جانبية', 736, 920],
        'bedroom-cream-upholstery.jpg' => ['ألواح منجّدة بلون كريمي مع مرايا جانبية وإنارة رأسية', 736, 971],
        'bedroom-lit-wood-slats.jpg' => ['ألواح سادة بين شرائح خشبية بإضاءة دافئة', 676, 1200],
        'bedroom-matte-panels.jpg' => ['ألواح مطفية بإضاءة خطية خلف رأس السرير', 736, 735],
        'bedroom-wood-panels.jpg' => ['خلفية خشبية بتقسيمات هندسية وإنارة جانبية', 736, 1160],
    ];
}

function rd_tv_wall_media() {
    return [
        'tv-wall-rounded-cabinet.jpg' => ['خلفية تلفزيون بخزانة سفلية خشبية ورفوف جانبية مضاءة', 736, 981],
        'tv-wall-floating-shelves.jpg' => ['مكان مدمج للشاشة مع رفوف خشبية ووحدة تخزين معلّقة', 735, 829],
        'tv-wall-recessed-screen.jpg' => ['شاشة مدمجة بين ألواح فاتحة مع شريط خشبي مضاء', 736, 966],
        'tv-wall-symmetric-shelves.jpg' => ['خلفية تلفزيون برفوف جانبية متناظرة وإضاءة دافئة', 736, 1104],
        'tv-wall-warm-niche.jpg' => ['وحدة تلفزيون بحواف مستديرة وتجويف جانبي مضاء', 736, 736],
        'tv-wall-backlit-wood.jpg' => ['شاشة على ألواح خشبية بإضاءة خلفية ووحدة تخزين معلّقة', 736, 922],
        'tv-wall-stone-fireplace.jpg' => ['شاشة فوق مدفأة ديكورية بين شرائح حجرية مضاءة', 735, 835],
        'tv-wall-stone-panels.jpg' => ['شاشة تلفزيون بين كسوتين حجريتين ووحدة سفلية فاتحة', 736, 963],
        'tv-wall-backlit-frame.jpg' => ['شاشة داخل إطار جداري بإضاءة مخفية ومرآة جانبية', 736, 736],
    ];
}

function rd_gallery_media() {
    static $media;
    return $media ??= rd_mirror_media() + rd_bedroom_media() + rd_tv_wall_media() + array_merge(...array_values(rd_additional_galleries()));
}

function rd_media() {
    return [
        'majlis' => 'مجلس معاصر بتشطيب رملي وخشب دافئ',
        'painting-service' => 'أسطوانة دهان على جدار فاتح وبجوارها مدخل بلون أخضر هادئ',
        'finishing-renovation-cover' => 'غرفة أثناء أعمال التشطيبات والترميم بألواح الجبس وتجهيز الجدران والأسقف',
        'suspended-ceilings-cover' => 'سقف جبس مستعار بإضاءة محيطية دافئة وخطوط إنارة متقاطعة',
        'exterior' => 'واجهة سكنية بدرجات حجرية ودهان فاتح',
        'screen' => 'جدار شاشة بشرائح خشبية وإضاءة رفوف',
        'ceiling' => 'سقف جبس بإنارة خطية ناعمة',
        'marble' => 'مدخل بكسوة حجرية وفواصل خشبية',
        'floor' => 'أرضية باركيه متعرجة بدرجة بلوط',
        'bedroom' => 'خلفية سرير بنسيج دافئ وإضاءة غائرة',
    ];
}

function rd_sections() {
    return [
        'services' => 'الخدمات', 'gallery' => 'المعرض', 'guides' => 'الأدلة والمقالات',
        'about' => 'من نحن', 'contact' => 'تواصل معنا', 'project-planning' => 'تجهيز المشروع',
        'materials-colors' => 'دليل الخامات والألوان', 'service-finder'=>'اختيار الخدمة', 'estimate'=>'تجهيز تقدير التكلفة', 'faq'=>'الأسئلة الشائعة', 'privacy-policy' => 'سياسة الخصوصية', 'spaces'=>'الديكور حسب المساحة',
    ] + ['property-types'=>'الديكور حسب نوع العقار','project-guides'=>'أدلة تجهيز وتنفيذ المشاريع','solutions'=>'حلول الديكور والتشطيبات','material-compare'=>'مقارنة الخامات التفاعلية','favorites'=>'التصاميم المفضلة'] + array_map(static fn($item) => $item['title'], rd_space_content()) + array_map(static fn($item) => $item['title'], rd_library_content());
}
