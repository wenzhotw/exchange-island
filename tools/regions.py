"""十座區域島與政大母島的設定。改這裡的數字，再執行 build_data.py。

k         一度（投影後）等於幾個場景單位，決定這座島多大
pos       全景中的位置（x 東、z 南）
c／fill   有學校的國家／填空國家：沒有學校，只為了讓輪廓完整
clip      國家只取這個經緯度範圍（西, 南, 東, 北）
swell     [(經度, 緯度, 強度, 範圍度數)] 擁擠的城市附近平滑放大，讓圓盤放得下。強度 1＝中心放大兩倍，不要超過 1.3
tweak     [((國家…), 倍率, (經度, 緯度), dx, dz)] 整塊以某一點為中心縮放再平移。用在香港、新加坡這種太小的地方
move      [((西, 南, 東, 北), dx, dz)] 落在範圍裡的小島整塊平移
wide      輪廓整圈加寬多少；fat＝[(經度, 緯度, 寬度[, 國家])] 指定某一塊陸地另外加寬（爪哇這種長條）
gap_sea   海峽至少留多寬；bay 窄於兩倍 bay 的海灣填平（預設 0.8）；min 保留的最小陸塊面積；r 圓角半徑
gap       學校之間最小距離；tree 樹叢間距（面數吃緊的島放大）；grove 同一叢裡兩棵樹的距離
hill      最多幾塊高地；open 學校南側多遠之內不放高地；tall 細高小物的半徑
marks     地標（造型代號, 顯示名稱, 經度, 緯度, 佔地半徑[, 'sea' 岸外｜'strait' 海峽裡]），放在真實位置，會避開學校與步道。造型在 js/models/marks/
"""

ZH = {
    # 有姐妹校的國家與地區
    '日本': 'Japan', '韓國': 'South Korea', '香港': 'Hong Kong', '泰國': 'Thailand', '越南': 'Vietnam', '馬來西亞': 'Malaysia',
    '印度尼西亞': 'Indonesia', '菲律賓': 'Philippines', '新加坡': 'Singapore', '印度': 'India', '美國': 'United States of America',
    '加拿大': 'Canada', '墨西哥': 'Mexico', '秘魯': 'Peru', '智利': 'Chile', '法國': 'France', '英國': 'United Kingdom',
    '荷蘭': 'Netherlands', '比利時': 'Belgium', '愛爾蘭': 'Ireland', '德國': 'Germany', '瑞士': 'Switzerland', '奧地利': 'Austria',
    '列支敦士登': 'Liechtenstein', '瑞典': 'Sweden', '丹麥': 'Denmark', '芬蘭': 'Finland', '挪威': 'Norway', '立陶宛': 'Lithuania',
    '捷克': 'Czechia', '波蘭': 'Poland', '匈牙利': 'Hungary', '西班牙': 'Spain', '義大利': 'Italy', '土耳其': 'Turkey', '台灣': 'Taiwan',
    # 填空國家
    '寮國': 'Laos', '柬埔寨': 'Cambodia', '緬甸': 'Myanmar', '汶萊': 'Brunei', '東帝汶': 'Timor-Leste', '孟加拉': 'Bangladesh',
    '葡萄牙': 'Portugal', '安道爾': 'Andorra', '盧森堡': 'Luxembourg', '拉脫維亞': 'Latvia', '愛沙尼亞': 'Estonia', '斯洛伐克': 'Slovakia',
    '瓜地馬拉': 'Guatemala', '貝里斯': 'Belize', '宏都拉斯': 'Honduras', '薩爾瓦多': 'El Salvador', '尼加拉瓜': 'Nicaragua',
    '哥斯大黎加': 'Costa Rica', '巴拿馬': 'Panama', '哥倫比亞': 'Colombia', '委內瑞拉': 'Venezuela', '蓋亞那': 'Guyana', '蘇利南': 'Suriname',
    '法屬圭亞那': 'France', '厄瓜多': 'Ecuador', '巴西': 'Brazil', '玻利維亞': 'Bolivia', '巴拉圭': 'Paraguay', '烏拉圭': 'Uruguay',
    '阿根廷': 'Argentina', '古巴': 'Cuba', '海地': 'Haiti', '多明尼加': 'Dominican Rep.',
}

SOUTH_AMERICA = ['哥倫比亞', '委內瑞拉', '蓋亞那', '蘇利南', '法屬圭亞那', '厄瓜多', '巴西', '玻利維亞', '巴拉圭', '烏拉圭', '阿根廷']
CENTRAL_AMERICA = ['瓜地馬拉', '貝里斯', '宏都拉斯', '薩爾瓦多', '尼加拉瓜', '哥斯大黎加', '巴拿馬', '古巴', '海地', '多明尼加']

REGIONS = [
    dict(
        k=22, key='home', zh='政大母島', en='NCCU Home Island', pos=(8, -2),
        c=['台灣'], clip={'台灣': (119.2, 21.7, 122.2, 25.5)}, min=1.5, r=0.6, gap=4, wide=0.1,
        marks=[
            ('siwei', '四維堂', 121.45, 24.75, 7.0), ('gatestone', '政大校名碑', 121.75, 24.4, 1.9), ('tower101', '台北 101', 121.65, 25.05, 2.2),
            ('gondola', '貓空纜車', 121.55, 24.3, 4.2), ('sunmoon', '日月潭', 120.9, 23.85, 4.4), ('lighthouse', '鵝鑾鼻燈塔', 120.86, 21.95, 1.8),
        ],
    ),
    dict(
        k=8.6, key='japan', zh='日本', en='Japan', pos=(96, -98),
        c=['日本'], clip={'日本': (128.3, 30.9, 146, 45.7)}, min=3, r=0.45, gap=6, wide=0.55, tall=0.95,
        swell=[(139.8, 35.8, 1.0, 1.4), (130.6, 33.2, 0.35, 1.2), (133.4, 33.8, 0.4, 0.9)],
        marks=[
            ('fuji', '富士山', 138.73, 35.36, 3.6), ('torii', '嚴島神社大鳥居', 132.32, 34.3, 1.4, 'strait'),
            ('pagoda', '五重塔', 135.8, 34.6, 1.9), ('snowlodge', '雪屋與雪人', 142.9, 43.4, 2.2),
        ],
    ),
    dict(
        k=16, key='korea', zh='韓國', en='Korea', pos=(2, -100),
        c=['韓國'], min=2, r=0.45, gap=6.2, wide=0.25, swell=[(126.98, 37.45, 1.25, 0.75)],
        marks=[('nseoul', 'N 首爾塔', 126.99, 37.55, 2.2), ('hanokgate', '韓式城門', 127.3, 36.7, 2.8), ('stoneman', '濟州石爺爺', 126.55, 33.38, 1.5)],
    ),
    dict(
        k=3.3, key='seasia', zh='東南亞・香港・印度', en='Southeast Asia, Hong Kong & India', pos=(-14, 98),
        c=['泰國', '越南', '馬來西亞', '印度尼西亞', '菲律賓', '印度', '香港', '新加坡'], fill=['寮國', '柬埔寨', '緬甸', '汶萊', '東帝汶', '孟加拉'],
        clip={'印度': (68, 7.5, 97.5, 36)}, lat=5, min=3.2, r=0.4, gap=5.6, wide=0.25, tree=8, hill=6,
        swell=[(100.6, 14.2, 1.1, 2.2), (121, 14.6, 1.0, 1.8), (105.8, 20.6, 0.9, 1.6), (101.9, 3.6, 1.2, 2.0), (106.9, 11, 0.4, 1.4)],
        tweak=[(('印度', '孟加拉'), 0.6, (92.5, 23), 0, 0), (('香港',), 16, (114.2, 22.35), 4, 0), (('新加坡',), 9, (103.82, 1.35), 9, -2.7)],
        move=[((129.5, -11, 141.5, 1), -14, -1)],
        fat=[(110, -7.4, 1.2), (121, 14.8, 0.6), (103.82, 1.35, 1.3, '新加坡')], grove=2.9,
        marks=[
            ('taj', '泰姬瑪哈陵', 78.04, 27.17, 3.4), ('chedi', '泰式佛塔', 100.0, 16.0, 2.3), ('petronas', '雙子星塔', 101.71, 3.16, 1.9),
            ('junk', '紅帆木船', 107.4, 20.4, 2.2, 'sea'), ('stilts', '高腳屋', 114.0, 0.2, 3.2),
        ],
    ),
    dict(
        k=2.75, key='namerica', zh='北美', en='North America', pos=(240, -72),
        c=['美國', '加拿大'], clip={'美國': (-170, 24, -60, 72), '加拿大': (-142, 41, -50, 76)}, proj='+proj=laea +lat_0=48 +lon_0=-98',
        bay=1.5, min=5, r=0.45, gap=5.8, wide=0.3, swell=[(-76, 41, 0.95, 5), (-121.5, 38, 0.4, 3)], tree=9, hill=2,
        marks=[
            ('liberty', '自由女神像', -74.04, 40.69, 2.2, 'sea'), ('peggy', '佩姬灣燈塔', -63.92, 44.49, 1.8), ('mesa', '紀念碑谷', -110.1, 36.98, 4.2),
            ('bridge', '金門大橋', -122.48, 37.82, 3.6, 'sea'), ('rockies', '洛磯山脈', -116.2, 51.4, 4.6),
        ],
    ),
    dict(
        k=1.55, key='latam', zh='拉丁美洲', en='Latin America', pos=(245, 88),
        c=['墨西哥', '秘魯', '智利'], fill=CENTRAL_AMERICA + SOUTH_AMERICA,
        clip={'智利': (-76, -56, -66, -17), '厄瓜多': (-82, -6, -75, 2), '法屬圭亞那': (-55, 2, -51, 6)},
        min=2.4, r=0.35, gap=6.4, wide=0.35, swell=[(-101, 22, 0.8, 8), (-89, 20, 0.45, 3.2)], tree=8, hill=6,
        marks=[('pyramid', '馬雅金字塔', -88.57, 20.68, 2.4), ('moai', '摩艾石像', -88.0, -27.1, 2.6, 'sea'), ('andes', '安地斯梯田', -72.54, -13.16, 3.4)],
    ),
    dict(
        k=7.2, key='weurope', zh='西歐', en='Western Europe', pos=(-238, -14),
        c=['法國', '英國', '荷蘭', '比利時', '愛爾蘭'], fill=['盧森堡'],
        clip={'法國': (-5.5, 41.2, 9.8, 51.3), '荷蘭': (3, 50.7, 7.3, 53.7), '英國': (-9, 49.5, 2, 59.4)},
        min=2.2, r=0.42, gap=5.8, wide=0.15, swell=[(4.9, 52.1, 0.9, 1.2), (2.4, 48.85, 0.7, 1.2), (5.0, 45.6, 0.5, 1.0)],
        marks=[('eiffel', '艾菲爾鐵塔', 2.29, 48.86, 2.6), ('bigben', '大笨鐘', -0.12, 51.5, 1.8), ('windmill', '荷蘭風車', 4.64, 51.88, 1.9), ('chateau', '法國古堡', 1.0, 47.3, 2.6)],
    ),
    dict(
        k=9.3, key='german', zh='德語區', en='Germany, Austria & Switzerland', pos=(-146, 10),
        c=['德國', '奧地利', '瑞士', '列支敦士登'], min=1.2, r=0.42, gap=5.8, wide=0.1, tree=7, hill=4, open=15,
        swell=[(9.0, 47.4, 0.9, 1.1), (8.6, 49.6, 0.35, 1.0)], tweak=[(('列支敦士登',), 1.35, (9.53, 47.15), 1, 1)],
        marks=[('brandenburg', '布蘭登堡門', 13.38, 52.52, 2.8), ('castle', '新天鵝堡', 10.75, 47.56, 2.6), ('matterhorn', '馬特洪峰', 7.66, 45.98, 2.6)],
    ),
    dict(
        k=6, key='nordic', zh='北歐・波羅的海', en='Nordics & Baltic', pos=(-178, -106),
        c=['挪威', '瑞典', '芬蘭', '丹麥', '立陶宛'], fill=['拉脫維亞', '愛沙尼亞'], clip={'挪威': (4, 57, 32, 71.5), '丹麥': (8, 54.4, 13, 58)},
        proj='+proj=laea +lat_0=62 +lon_0=17', min=2.2, r=0.4, gap=6.4, wide=0.3, swell=[(10.6, 55.9, 0.9, 1.3)],
        marks=[('bryggen', '卑爾根彩色木屋', 5.32, 60.4, 2.9), ('viking', '維京船', 9.8, 58.6, 2.8, 'sea'), ('cabin', '雪中木屋', 25.8, 66.4, 2.4)],
    ),
    dict(
        k=7.7, key='ceurope', zh='中東歐', en='Central Europe', pos=(-84, -38),
        c=['波蘭', '捷克', '匈牙利'], fill=['斯洛伐克'], min=2, r=0.42, gap=6.4, wide=0.1, swell=[(15.8, 49.8, 0.5, 1.8)],
        marks=[('parliament', '匈牙利國會大廈', 19.05, 47.51, 3.0), ('twinspire', '布拉格提恩教堂', 14.42, 50.09, 2.0), ('mermaidtown', '華沙老城廣場', 21.01, 52.25, 2.6)],
    ),
    dict(
        k=4.1, key='med', zh='地中海', en='Mediterranean', pos=(-184, 106),
        c=['西班牙', '義大利', '土耳其'], fill=['葡萄牙', '安道爾'], clip={'西班牙': (-10, 35.8, 4.5, 44), '葡萄牙': (-10, 36, -6, 43)},
        min=2.2, r=0.4, gap=6, wide=0.45, swell=[(28.9, 41.1, 1.25, 2.2), (2, 41.5, 0.4, 1.2), (9.9, 45.5, 0.4, 1.6)],
        move=[((-10, 35, 5, 44), 10, 0), ((25, 35, 45.5, 43), -15, 0)],
        marks=[
            ('pisa', '比薩斜塔', 10.4, 43.72, 1.7), ('mancha', '拉曼查風車', -3.6, 39.4, 2.4),
            ('mosque', '藍色清真寺', 28.98, 41.0, 3.0), ('balloons', '卡帕多奇亞熱氣球', 34.83, 38.64, 3.4),
        ],
    ),
]

# 清單英文欄多半是全大寫，自動改大小寫之後仍不對的，以及各校官網寫法和清單不同的（2026-12-27 逐一看過官網），在這裡指定
EN_FIX = {
    '亞太大學交流會': 'University Mobility in Asia and the Pacific (UMAP)',
    '京仁教育大學': 'Gyeongin National University of Education (GINUE)',
    '漢陽大學': 'Hanyang University',
    '香港科技大學': 'The Hong Kong University of Science and Technology (HKUST)',
    '國立發展管理學院': 'National Institute of Development Administration (NIDA)',
    '德拉薩大學': 'De La Salle University',
    '越南河內國家大學所屬外國語大學': 'University of Languages and International Studies, VNU Hanoi (VNU-ULIS)',
    '峴港大學所屬經濟大學': 'University of Economics, The University of Danang (DUE)',
    '恩迪考特學院': 'Endicott College',
    '蒙特婁大學': 'Université de Montréal',
    '蒙特婁商學院': 'HEC Montréal',
    '南卡羅來納大學－哥倫比亞': 'University of South Carolina',
    '蒙特瑞技術研究學院': 'Instituto Tecnológico y de Estudios Superiores de Monterrey (ITESM)',
    '法語天主教魯汶大學': 'Université catholique de Louvain',
    '荷榭大學': 'La Rochelle Université',
    '雷恩第二大學': 'Université Rennes 2',
    '里昂第二大學': 'Université Lumière Lyon 2',
    '里昂第三大學': 'Université Jean Moulin Lyon 3',
    '格勒諾柏阿爾卑斯大學': 'Université Grenoble Alpes',
    '東方語言文化學院': 'National Institute of Oriental Languages and Civilizations (INALCO)',
    '鹿特丹大學': 'Erasmus University Rotterdam (ESHCC)',
    '哥廷根大學': 'University of Göttingen',
    '維爾茨堡大學': 'University of Würzburg',
    '林雪平大學': 'Linköping University',
    '馬德里卡洛斯三世大學': 'Universidad Carlos III de Madrid',
    '巴塞隆納自治大學': 'Universitat Autònoma de Barcelona',
    '帕拉斯基大學': 'Palacký University Olomouc',
    '佩奇大學': 'University of Pécs',
    '瓜達拉哈拉自治大學': 'Universidad Autónoma de Guadalajara',
    '香港中文大學': 'The Chinese University of Hong Kong (CUHK)',
    '國立日惹大學': 'Universitas Gadjah Mada (UGM)',
    '國立印尼大學': 'Universitas Indonesia',
    '馬來亞大學': 'Universiti Malaya',
    '馬來西亞國立大學': 'Universiti Kebangsaan Malaysia (UKM)',
    '金德爾全球大學': 'O.P. Jindal Global University',
    '越南河內國家大學所屬人文與社會科學大學': 'VNU University of Social Sciences and Humanities (VNU-USSH)',
    '越南河內國立大學所屬經濟大學': 'VNU University of Economics and Business (VNU-UEB)',
    '胡志明市國家大學所屬人文與社會科學大學': 'University of Social Sciences and Humanities, Vietnam National University Ho Chi Minh City',
    '紐約州立大學水牛城分校': 'University at Buffalo, The State University of New York',
    '新索邦大學': 'Université Sorbonne Nouvelle',
    '巴黎高等商業學校': 'ISC Paris Business School',
    '克姆斯應用科學大學': 'IMC Krems University of Applied Sciences',
    '蘇黎士應用科學大學': 'ZHAW Zurich University of Applied Sciences',
    '柏林自由大學': 'Freie Universität Berlin',
    '海德堡大學': 'Heidelberg University',
    '基爾大學': 'Kiel University',
    '坦佩雷大學': 'Tampere University',
    '托倫哥白尼大學': 'Nicolaus Copernicus University in Toruń',
    '居里夫人大學': 'Maria Curie-Skłodowska University',
    '亞當密茨凱維奇大學': 'Adam Mickiewicz University, Poznań',
    '查理士大學': 'Charles University',
    '科曲大學': 'Koç University',
    '薩班哲大學': 'Sabancı University',
    '海峽大學': 'Boğaziçi University',
    '卡洛‧卡坦尼奧自由大學': 'LIUC – Cattaneo University',
    '羅馬國際社會科學自由大學': 'Luiss Guido Carli',
}
