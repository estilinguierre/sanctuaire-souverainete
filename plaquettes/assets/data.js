/* ==========================================================================
   Plaquettes pédagogiques — contenu trilingue FR · PT-BR · EN
   --------------------------------------------------------------------------
   Format d'une carte : [icône, "FRANÇAIS", "português", "english"]
   L'icône peut être :
     - un emoji             "🐄"          → icône OpenMoji (dossier icons/)
     - une couleur          "#E53935"      → pastille de couleur
     - une forme            "shape:circle" → forme géométrique dessinée
     - un nombre / texte    "txt:7"        → grand caractère
     - un élément chimique  "el:26:Fe:55,85:tm" → case du tableau périodique
       (numéro:symbole:masse:catégorie)
   Voir guide-contenu.html pour ajouter une série.
   ========================================================================== */

const PLQ_DATA = {
  groups: [
    /* 1 ─────────────────────────────────────────────────────────────── */
    {
      id: "monde", icon: "🌍", color: "#2E7D32",
      name: { fr: "Découvrir le monde", pt: "Descobrir o mundo", en: "Discover the world" },
      themes: [
        {
          id: "animaux", icon: "🐾",
          name: { fr: "Animaux & monde vivant", pt: "Animais & seres vivos", en: "Animals & living world" },
          series: [
            { id: "ferme", icon: "🐄",
              name: { fr: "Animaux de la ferme", pt: "Animais da fazenda", en: "Farm animals" },
              desc: { fr: "Reconnaître et nommer les animaux qui vivent à la ferme.",
                      pt: "Reconhecer e nomear os animais que vivem na fazenda.",
                      en: "Recognise and name the animals living on a farm." },
              items: [
                ["🐄", "VACHE", "vaca", "cow"],
                ["🐖", "COCHON", "porco", "pig"],
                ["🐑", "MOUTON", "ovelha", "sheep"],
                ["🐐", "CHÈVRE", "cabra", "goat"],
                ["🐓", "COQ", "galo", "rooster"],
                ["🐎", "CHEVAL", "cavalo", "horse"],
                ["🦆", "CANARD", "pato", "duck"] ] },
            { id: "foret", icon: "🦊",
              name: { fr: "Animaux de la forêt", pt: "Animais da floresta", en: "Forest animals" },
              desc: { fr: "Découvrir les habitants des bois et des forêts.",
                      pt: "Descobrir os habitantes dos bosques e florestas.",
                      en: "Discover the inhabitants of woods and forests." },
              items: [
                ["🦊", "RENARD", "raposa", "fox"],
                ["🐻", "OURS", "urso", "bear"],
                ["🦌", "CERF", "cervo", "deer"],
                ["🦉", "HIBOU", "coruja", "owl"],
                ["🐿️", "ÉCUREUIL", "esquilo", "squirrel"],
                ["🦔", "HÉRISSON", "ouriço", "hedgehog"],
                ["🐗", "SANGLIER", "javali", "wild boar"] ] },
            { id: "savane", icon: "🦁",
              name: { fr: "Animaux de la savane", pt: "Animais da savana", en: "Savanna animals" },
              desc: { fr: "Partir à la rencontre des grands animaux d'Afrique.",
                      pt: "Conhecer os grandes animais da África.",
                      en: "Meet the great animals of Africa." },
              items: [
                ["🦁", "LION", "leão", "lion"],
                ["🐘", "ÉLÉPHANT", "elefante", "elephant"],
                ["🦒", "GIRAFE", "girafa", "giraffe"],
                ["🦓", "ZÈBRE", "zebra", "zebra"],
                ["🦛", "HIPPOPOTAME", "hipopótamo", "hippopotamus"],
                ["🦏", "RHINOCÉROS", "rinoceronte", "rhinoceros"],
                ["🐆", "LÉOPARD", "leopardo", "leopard"] ] },
            { id: "amazonie", icon: "🦜",
              name: { fr: "Animaux d'Amazonie", pt: "Animais da Amazônia", en: "Amazon animals" },
              desc: { fr: "Explorer la plus grande forêt tropicale du monde, au Brésil.",
                      pt: "Explorar a maior floresta tropical do mundo, no Brasil.",
                      en: "Explore the world's largest rainforest, in Brazil." },
              items: [
                ["🐆", "JAGUAR", "onça-pintada", "jaguar"],
                ["🦥", "PARESSEUX", "bicho-preguiça", "sloth"],
                ["🐒", "SINGE", "macaco", "monkey"],
                ["🐍", "SERPENT", "cobra", "snake"],
                ["🐊", "CAÏMAN", "jacaré", "caiman"],
                ["🦜", "ARA", "arara", "macaw"],
                ["🐸", "GRENOUILLE", "rã", "frog"] ] },
            { id: "ocean", icon: "🐬",
              name: { fr: "Animaux de l'océan", pt: "Animais do oceano", en: "Ocean animals" },
              desc: { fr: "Plonger à la découverte de la vie marine.",
                      pt: "Mergulhar para descobrir a vida marinha.",
                      en: "Dive in and discover sea life." },
              items: [
                ["🐬", "DAUPHIN", "golfinho", "dolphin"],
                ["🐋", "BALEINE", "baleia", "whale"],
                ["🦈", "REQUIN", "tubarão", "shark"],
                ["🐙", "PIEUVRE", "polvo", "octopus"],
                ["🐢", "TORTUE DE MER", "tartaruga-marinha", "sea turtle"],
                ["🦀", "CRABE", "caranguejo", "crab"],
                ["🐠", "POISSON", "peixe", "fish"] ] },
            { id: "oiseaux", icon: "🦅",
              name: { fr: "Oiseaux", pt: "Aves", en: "Birds" },
              desc: { fr: "Observer et reconnaître des oiseaux du monde entier.",
                      pt: "Observar e reconhecer aves do mundo inteiro.",
                      en: "Observe and recognise birds from around the world." },
              items: [
                ["🦅", "AIGLE", "águia", "eagle"],
                ["🦜", "PERROQUET", "papagaio", "parrot"],
                ["🦢", "CYGNE", "cisne", "swan"],
                ["🐧", "MANCHOT", "pinguim", "penguin"],
                ["🦩", "FLAMANT ROSE", "flamingo", "flamingo"],
                ["🕊️", "COLOMBE", "pomba", "dove"],
                ["🦚", "PAON", "pavão", "peacock"] ] },
            { id: "petitesbetes", icon: "🐞",
              name: { fr: "Petites bêtes", pt: "Bichinhos", en: "Minibeasts" },
              desc: { fr: "Insectes et petites bêtes du jardin.",
                      pt: "Insetos e bichinhos do jardim.",
                      en: "Insects and small creatures of the garden." },
              items: [
                ["🐝", "ABEILLE", "abelha", "bee"],
                ["🦋", "PAPILLON", "borboleta", "butterfly"],
                ["🐞", "COCCINELLE", "joaninha", "ladybird"],
                ["🐜", "FOURMI", "formiga", "ant"],
                ["🦗", "GRILLON", "grilo", "cricket"],
                ["🪲", "SCARABÉE", "besouro", "beetle"],
                ["🐌", "ESCARGOT", "caracol", "snail"] ] }
          ]
        },
        {
          id: "plantes", icon: "🌱",
          name: { fr: "Plantes & jardin", pt: "Plantas & jardim", en: "Plants & garden" },
          series: [
            { id: "plantes", icon: "🌻",
              name: { fr: "Plantes & jardin", pt: "Plantas & jardim", en: "Plants & garden" },
              desc: { fr: "Nommer les plantes et observer comment elles poussent.",
                      pt: "Nomear as plantas e observar como elas crescem.",
                      en: "Name plants and observe how they grow." },
              items: [
                ["🌻", "TOURNESOL", "girassol", "sunflower"],
                ["🌳", "ARBRE", "árvore", "tree"],
                ["🌷", "TULIPE", "tulipa", "tulip"],
                ["🌵", "CACTUS", "cacto", "cactus"],
                ["🍄", "CHAMPIGNON", "cogumelo", "mushroom"],
                ["🌱", "POUSSE", "broto", "sprout"],
                ["🍂", "FEUILLE MORTE", "folha seca", "fallen leaf"] ] }
          ]
        },
        {
          id: "corps", icon: "🫀",
          name: { fr: "Corps humain & santé", pt: "Corpo humano & saúde", en: "Human body & health" },
          series: [
            { id: "corps", icon: "✋",
              name: { fr: "Le corps humain", pt: "O corpo humano", en: "The human body" },
              desc: { fr: "Nommer les parties du corps et les organes des sens.",
                      pt: "Nomear as partes do corpo e os órgãos dos sentidos.",
                      en: "Name the parts of the body and the sense organs." },
              items: [
                ["👁️", "ŒIL", "olho", "eye"],
                ["👂", "OREILLE", "orelha", "ear"],
                ["👃", "NEZ", "nariz", "nose"],
                ["👄", "BOUCHE", "boca", "mouth"],
                ["✋", "MAIN", "mão", "hand"],
                ["🦶", "PIED", "pé", "foot"],
                ["🫀", "CŒUR", "coração", "heart"] ] },
            { id: "sante", icon: "🧼",
              name: { fr: "Hygiène & santé", pt: "Higiene & saúde", en: "Hygiene & health" },
              desc: { fr: "Prendre soin de soi : gestes d'hygiène et soins.",
                      pt: "Cuidar de si: hábitos de higiene e cuidados.",
                      en: "Taking care of yourself: hygiene and care." },
              items: [
                ["🪥", "BROSSE À DENTS", "escova de dentes", "toothbrush"],
                ["🧼", "SAVON", "sabonete", "soap"],
                ["🩺", "STÉTHOSCOPE", "estetoscópio", "stethoscope"],
                ["💊", "MÉDICAMENT", "remédio", "medicine"],
                ["🩹", "PANSEMENT", "curativo", "bandage"],
                ["🌡️", "THERMOMÈTRE", "termômetro", "thermometer"],
                ["😴", "SOMMEIL", "sono", "sleep"] ] }
          ]
        },
        {
          id: "meteo", icon: "⛅",
          name: { fr: "Temps, saisons & météo", pt: "Tempo, estações & clima", en: "Time, seasons & weather" },
          series: [
            { id: "meteo", icon: "⛅",
              name: { fr: "La météo", pt: "O clima", en: "The weather" },
              desc: { fr: "Décrire le temps qu'il fait aujourd'hui.",
                      pt: "Descrever o tempo que está fazendo hoje.",
                      en: "Describe today's weather." },
              items: [
                ["☀️", "SOLEIL", "sol", "sun"],
                ["🌧️", "PLUIE", "chuva", "rain"],
                ["❄️", "NEIGE", "neve", "snow"],
                ["🌬️", "VENT", "vento", "wind"],
                ["⛈️", "ORAGE", "tempestade", "thunderstorm"],
                ["🌈", "ARC-EN-CIEL", "arco-íris", "rainbow"],
                ["🌫️", "BROUILLARD", "neblina", "fog"] ] },
            { id: "saisons", icon: "🍁",
              name: { fr: "Saisons & temps qui passe", pt: "Estações & passagem do tempo", en: "Seasons & passing time" },
              desc: { fr: "Se repérer dans l'année et dans la journée.",
                      pt: "Situar-se no ano e no dia.",
                      en: "Find your way through the year and the day." },
              items: [
                ["🌸", "PRINTEMPS", "primavera", "spring"],
                ["🏖️", "ÉTÉ", "verão", "summer"],
                ["🍁", "AUTOMNE", "outono", "autumn"],
                ["⛄", "HIVER", "inverno", "winter"],
                ["📅", "CALENDRIER", "calendário", "calendar"],
                ["⏰", "RÉVEIL", "despertador", "alarm clock"],
                ["⌛", "SABLIER", "ampulheta", "hourglass"] ] }
          ]
        }
      ]
    },

    /* 2 ─────────────────────────────────────────────────────────────── */
    {
      id: "quotidien", icon: "🏠", color: "#E65100",
      name: { fr: "Vie quotidienne", pt: "Vida cotidiana", en: "Everyday life" },
      themes: [
        {
          id: "objets", icon: "🪑",
          name: { fr: "Objets & mobilier", pt: "Objetos & móveis", en: "Objects & furniture" },
          series: [
            { id: "mobilier", icon: "🛋️",
              name: { fr: "Objets & mobilier", pt: "Objetos & móveis", en: "Objects & furniture" },
              desc: { fr: "Nommer les objets et les meubles de la maison.",
                      pt: "Nomear os objetos e os móveis da casa.",
                      en: "Name the objects and furniture in the house." },
              items: [
                ["🪑", "CHAISE", "cadeira", "chair"],
                ["🛏️", "LIT", "cama", "bed"],
                ["🛋️", "CANAPÉ", "sofá", "sofa"],
                ["🚪", "PORTE", "porta", "door"],
                ["🪟", "FENÊTRE", "janela", "window"],
                ["🪞", "MIROIR", "espelho", "mirror"],
                ["💡", "AMPOULE", "lâmpada", "light bulb"] ] }
          ]
        },
        {
          id: "atelier", icon: "🧰",
          name: { fr: "Matériel, atelier & outils", pt: "Material, oficina & ferramentas", en: "Equipment, workshop & tools" },
          series: [
            { id: "outils", icon: "🔨",
              name: { fr: "Outils de l'atelier", pt: "Ferramentas da oficina", en: "Workshop tools" },
              desc: { fr: "Reconnaître les outils de base du bricolage et de l'atelier.",
                      pt: "Reconhecer as ferramentas básicas da oficina.",
                      en: "Recognise basic DIY and workshop tools." },
              items: [
                ["🔨", "MARTEAU", "martelo", "hammer"],
                ["🪚", "SCIE", "serrote", "hand saw"],
                ["🔧", "CLÉ PLATE", "chave de boca", "spanner"],
                ["🪛", "TOURNEVIS", "chave de fenda", "screwdriver"],
                ["📏", "RÈGLE", "régua", "ruler"],
                ["🔩", "BOULON", "parafuso e porca", "nut and bolt"],
                ["🗜️", "SERRE-JOINT", "grampo", "clamp"] ] },
            { id: "securite", icon: "🦺",
              name: { fr: "Sécurité à l'atelier", pt: "Segurança na oficina", en: "Workshop safety" },
              desc: { fr: "Les équipements de protection avant de travailler.",
                      pt: "Os equipamentos de proteção antes de trabalhar.",
                      en: "Protective equipment before starting work." },
              items: [
                ["🥽", "LUNETTES DE PROTECTION", "óculos de proteção", "safety goggles"],
                ["🧤", "GANTS", "luvas", "gloves"],
                ["⛑️", "CASQUE", "capacete", "helmet"],
                ["🦺", "GILET DE SÉCURITÉ", "colete refletivo", "safety vest"],
                ["🧯", "EXTINCTEUR", "extintor", "fire extinguisher"],
                ["🪜", "ÉCHELLE", "escada", "ladder"],
                ["🧲", "AIMANT", "ímã", "magnet"] ] },
            { id: "scolaire", icon: "✏️",
              name: { fr: "Matériel scolaire", pt: "Material escolar", en: "School supplies" },
              desc: { fr: "Le matériel de la trousse et du cartable.",
                      pt: "O material do estojo e da mochila.",
                      en: "What's in the pencil case and school bag." },
              items: [
                ["✏️", "CRAYON", "lápis", "pencil"],
                ["✂️", "CISEAUX", "tesoura", "scissors"],
                ["📐", "ÉQUERRE", "esquadro", "set square"],
                ["🎒", "CARTABLE", "mochila", "school bag"],
                ["📒", "CAHIER", "caderno", "notebook"],
                ["🖍️", "CRAIE DE CIRE", "giz de cera", "crayon"],
                ["🧮", "BOULIER", "ábaco", "abacus"] ] }
          ]
        },
        {
          id: "alimentation", icon: "🍎",
          name: { fr: "Alimentation & cuisine", pt: "Alimentação & cozinha", en: "Food & cooking" },
          series: [
            { id: "fruits", icon: "🍎",
              name: { fr: "Les fruits", pt: "As frutas", en: "Fruit" },
              desc: { fr: "Goûter et nommer les fruits d'ici et d'ailleurs.",
                      pt: "Provar e nomear frutas daqui e de outros lugares.",
                      en: "Taste and name fruit from here and elsewhere." },
              items: [
                ["🍎", "POMME", "maçã", "apple"],
                ["🍌", "BANANE", "banana", "banana"],
                ["🍓", "FRAISE", "morango", "strawberry"],
                ["🍇", "RAISIN", "uva", "grapes"],
                ["🍊", "ORANGE", "laranja", "orange"],
                ["🍍", "ANANAS", "abacaxi", "pineapple"],
                ["🥭", "MANGUE", "manga", "mango"] ] },
            { id: "legumes", icon: "🥕",
              name: { fr: "Les légumes", pt: "Os legumes", en: "Vegetables" },
              desc: { fr: "Reconnaître les légumes du potager et du marché.",
                      pt: "Reconhecer os legumes da horta e da feira.",
                      en: "Recognise vegetables from the garden and the market." },
              items: [
                ["🥕", "CAROTTE", "cenoura", "carrot"],
                ["🍅", "TOMATE", "tomate", "tomato"],
                ["🥔", "POMME DE TERRE", "batata", "potato"],
                ["🥦", "BROCOLI", "brócolis", "broccoli"],
                ["🌽", "MAÏS", "milho", "corn"],
                ["🧅", "OIGNON", "cebola", "onion"],
                ["🥒", "CONCOMBRE", "pepino", "cucumber"] ] },
            { id: "cuisine", icon: "🍳",
              name: { fr: "À la cuisine", pt: "Na cozinha", en: "In the kitchen" },
              desc: { fr: "Ustensiles et aliments de base pour cuisiner.",
                      pt: "Utensílios e alimentos básicos para cozinhar.",
                      en: "Basic utensils and food for cooking." },
              items: [
                ["🍳", "POÊLE", "frigideira", "frying pan"],
                ["🥄", "CUILLÈRE", "colher", "spoon"],
                ["🍴", "COUVERTS", "talheres", "cutlery"],
                ["🥣", "BOL", "tigela", "bowl"],
                ["🍞", "PAIN", "pão", "bread"],
                ["🧀", "FROMAGE", "queijo", "cheese"],
                ["🥛", "LAIT", "leite", "milk"] ] }
          ]
        },
        {
          id: "transports", icon: "🚲",
          name: { fr: "Transports & mobilité", pt: "Transportes & mobilidade", en: "Transport & mobility" },
          series: [
            { id: "transports", icon: "🚌",
              name: { fr: "Les transports", pt: "Os meios de transporte", en: "Means of transport" },
              desc: { fr: "Se déplacer sur terre, sur l'eau et dans les airs.",
                      pt: "Deslocar-se por terra, pela água e pelo ar.",
                      en: "Travelling by land, water and air." },
              items: [
                ["🚗", "VOITURE", "carro", "car"],
                ["🚌", "BUS", "ônibus", "bus"],
                ["🚲", "VÉLO", "bicicleta", "bicycle"],
                ["🚆", "TRAIN", "trem", "train"],
                ["✈️", "AVION", "avião", "aeroplane"],
                ["⛵", "VOILIER", "veleiro", "sailing boat"],
                ["🚁", "HÉLICOPTÈRE", "helicóptero", "helicopter"] ] },
            { id: "routiere", icon: "🚦",
              name: { fr: "Sécurité routière", pt: "Segurança no trânsito", en: "Road safety" },
              desc: { fr: "Les règles et les signaux pour circuler en sécurité.",
                      pt: "As regras e os sinais para circular com segurança.",
                      en: "Rules and signals to get around safely." },
              items: [
                ["🚦", "FEU TRICOLORE", "semáforo", "traffic light"],
                ["🛑", "STOP", "pare", "stop"],
                ["🚸", "TRAVERSÉE D'ENFANTS", "travessia de crianças", "children crossing"],
                ["🚶", "PIÉTON", "pedestre", "pedestrian"],
                ["🚴", "CYCLISTE", "ciclista", "cyclist"],
                ["🛴", "TROTTINETTE", "patinete", "kick scooter"],
                ["⛽", "STATION-SERVICE", "posto de gasolina", "petrol station"] ] }
          ]
        }
      ]
    },

    /* 3 ─────────────────────────────────────────────────────────────── */
    {
      id: "societe", icon: "🤝", color: "#1565C0",
      name: { fr: "Société & citoyenneté", pt: "Sociedade & cidadania", en: "Society & citizenship" },
      themes: [
        {
          id: "metiers", icon: "🧑‍🔧",
          name: { fr: "Métiers & orientation", pt: "Profissões & orientação", en: "Jobs & careers" },
          series: [
            { id: "metiers", icon: "🧑‍🏭",
              name: { fr: "Les métiers", pt: "As profissões", en: "Jobs" },
              desc: { fr: "Découvrir des métiers pour imaginer son avenir.",
                      pt: "Descobrir profissões para imaginar o futuro.",
                      en: "Discover jobs to imagine your future." },
              items: [
                ["🧑‍⚕️", "MÉDECIN", "médico(a)", "doctor"],
                ["🧑‍🏫", "ENSEIGNANT", "professor(a)", "teacher"],
                ["🧑‍🍳", "CUISINIER", "cozinheiro(a)", "cook"],
                ["🧑‍🌾", "AGRICULTEUR", "agricultor(a)", "farmer"],
                ["🧑‍🚒", "POMPIER", "bombeiro(a)", "firefighter"],
                ["🧑‍🔧", "MÉCANICIEN", "mecânico(a)", "mechanic"],
                ["🧑‍🏭", "SOUDEUR", "soldador(a)", "welder"],
                ["👷", "MAÇON", "pedreiro(a)", "bricklayer"],
                ["🧑‍🔬", "SCIENTIFIQUE", "cientista", "scientist"],
                ["🧑‍💻", "INFORMATICIEN", "programador(a)", "programmer"],
                ["🧑‍✈️", "PILOTE", "piloto", "pilot"],
                ["👮", "POLICIER", "policial", "police officer"],
                ["🧑‍🎨", "ARTISTE", "artista", "artist"],
                ["🧑‍⚖️", "JUGE", "juiz(a)", "judge"],
                ["🧑‍🚀", "ASTRONAUTE", "astronauta", "astronaut"] ] }
          ]
        },
        {
          id: "emotions", icon: "😊",
          name: { fr: "Émotions & compétences sociales", pt: "Emoções & habilidades sociais", en: "Emotions & social skills" },
          series: [
            { id: "emotions", icon: "😀",
              name: { fr: "Les émotions", pt: "As emoções", en: "Emotions" },
              desc: { fr: "Reconnaître et nommer ce que l'on ressent.",
                      pt: "Reconhecer e nomear o que sentimos.",
                      en: "Recognise and name what we feel." },
              items: [
                ["😀", "JOIE", "alegria", "joy"],
                ["😢", "TRISTESSE", "tristeza", "sadness"],
                ["😠", "COLÈRE", "raiva", "anger"],
                ["😨", "PEUR", "medo", "fear"],
                ["😲", "SURPRISE", "surpresa", "surprise"],
                ["🤢", "DÉGOÛT", "nojo", "disgust"],
                ["😌", "CALME", "calma", "calm"] ] },
            { id: "social", icon: "🤝",
              name: { fr: "Vivre ensemble", pt: "Viver juntos", en: "Living together" },
              desc: { fr: "Les gestes et les mots qui aident à bien vivre ensemble.",
                      pt: "Os gestos e as palavras que ajudam a conviver bem.",
                      en: "Gestures and words that help us live well together." },
              items: [
                ["🤝", "COOPÉRER", "cooperar", "cooperate"],
                ["👂", "ÉCOUTER", "escutar", "listen"],
                ["🙏", "REMERCIER", "agradecer", "thank"],
                ["🫂", "CONSOLER", "consolar", "comfort"],
                ["🙋", "DEMANDER LA PAROLE", "pedir a palavra", "raise your hand"],
                ["🤲", "PARTAGER", "compartilhar", "share"],
                ["🫶", "RESPECTER", "respeitar", "respect"] ] }
          ]
        },
        {
          id: "ville", icon: "🏙️",
          name: { fr: "Ville & services", pt: "Cidade & serviços", en: "Town & services" },
          series: [
            { id: "ville", icon: "🏛️",
              name: { fr: "Ville & services", pt: "Cidade & serviços", en: "Town & services" },
              desc: { fr: "Les lieux et les services publics du quartier.",
                      pt: "Os lugares e os serviços públicos do bairro.",
                      en: "Places and public services in the neighbourhood." },
              items: [
                ["🏫", "ÉCOLE", "escola", "school"],
                ["🏥", "HÔPITAL", "hospital", "hospital"],
                ["🏤", "BUREAU DE POSTE", "agência dos correios", "post office"],
                ["🏦", "BANQUE", "banco", "bank"],
                ["🏛️", "MAIRIE", "prefeitura", "town hall"],
                ["📚", "BIBLIOTHÈQUE", "biblioteca", "library"],
                ["🛒", "SUPERMARCHÉ", "supermercado", "supermarket"] ] }
          ]
        },
        {
          id: "histoire", icon: "🏰",
          name: { fr: "Histoire & patrimoine", pt: "História & patrimônio", en: "History & heritage" },
          series: [
            { id: "histoire", icon: "🏰",
              name: { fr: "Les grandes périodes", pt: "Os grandes períodos", en: "Great periods" },
              desc: { fr: "Se repérer dans le temps, de la Préhistoire à nos jours.",
                      pt: "Situar-se no tempo, da Pré-História aos dias de hoje.",
                      en: "Find your way through time, from Prehistory to today." },
              items: [
                ["🦴", "PRÉHISTOIRE", "Pré-História", "Prehistory"],
                ["🏺", "ANTIQUITÉ", "Antiguidade", "Antiquity"],
                ["🏰", "MOYEN ÂGE", "Idade Média", "Middle Ages"],
                ["⛵", "GRANDES DÉCOUVERTES", "Grandes Navegações", "Age of Discovery"],
                ["🏭", "RÉVOLUTION INDUSTRIELLE", "Revolução Industrial", "Industrial Revolution"],
                ["🗼", "TOUR EIFFEL", "Torre Eiffel", "Eiffel Tower"],
                ["🏛️", "MONUMENT", "monumento", "monument"] ] }
          ]
        },
        {
          id: "economie", icon: "🪙",
          name: { fr: "Économie", pt: "Economia", en: "Economy" },
          series: [
            { id: "argent", icon: "🐷",
              name: { fr: "L'argent au quotidien", pt: "O dinheiro no dia a dia", en: "Everyday money" },
              desc: { fr: "Comprendre l'argent, l'épargne et les achats.",
                      pt: "Entender o dinheiro, a poupança e as compras.",
                      en: "Understand money, saving and shopping." },
              items: [
                ["🪙", "PIÈCE DE MONNAIE", "moeda", "coin"],
                ["💶", "BILLET", "cédula", "banknote"],
                ["🐷", "TIRELIRE", "cofrinho", "piggy bank"],
                ["🛍️", "ACHETER", "comprar", "buy"],
                ["🏷️", "PRIX", "preço", "price"],
                ["🧾", "TICKET DE CAISSE", "nota fiscal", "receipt"],
                ["💳", "CARTE BANCAIRE", "cartão bancário", "bank card"] ] }
          ]
        }
      ]
    },

    /* 4 ─────────────────────────────────────────────────────────────── */
    {
      id: "territoires", icon: "🗺️", color: "#00838F",
      name: { fr: "Territoires", pt: "Territórios", en: "Territories" },
      themes: [
        {
          id: "pays", icon: "🗺️",
          name: { fr: "Pays & géographie", pt: "Países & geografia", en: "Countries & geography" },
          series: [
            { id: "pays", icon: "🇧🇷",
              name: { fr: "Pays & drapeaux", pt: "Países & bandeiras", en: "Countries & flags" },
              desc: { fr: "Reconnaître des pays et leurs drapeaux.",
                      pt: "Reconhecer países e suas bandeiras.",
                      en: "Recognise countries and their flags." },
              items: [
                ["🇫🇷", "FRANCE", "França", "France"],
                ["🇧🇷", "BRÉSIL", "Brasil", "Brazil"],
                ["🇵🇹", "PORTUGAL", "Portugal", "Portugal"],
                ["🇨🇦", "CANADA", "Canadá", "Canada"],
                ["🇸🇳", "SÉNÉGAL", "Senegal", "Senegal"],
                ["🇯🇵", "JAPON", "Japão", "Japan"],
                ["🇬🇧", "ROYAUME-UNI", "Reino Unido", "United Kingdom"] ] },
            { id: "paysages", icon: "🏔️",
              name: { fr: "Paysages", pt: "Paisagens", en: "Landscapes" },
              desc: { fr: "Décrire les grands paysages de la planète.",
                      pt: "Descrever as grandes paisagens do planeta.",
                      en: "Describe the great landscapes of the planet." },
              items: [
                ["🏔️", "MONTAGNE", "montanha", "mountain"],
                ["🌋", "VOLCAN", "vulcão", "volcano"],
                ["🏝️", "ÎLE", "ilha", "island"],
                ["🏜️", "DÉSERT", "deserto", "desert"],
                ["🏞️", "VALLÉE", "vale", "valley"],
                ["🌊", "OCÉAN", "oceano", "ocean"],
                ["🌲", "FORÊT", "floresta", "forest"] ] }
          ]
        },
        {
          id: "terre", icon: "🪨",
          name: { fr: "Terre & géologie", pt: "Terra & geologia", en: "Earth & geology" },
          series: [
            { id: "geologie", icon: "🪨",
              name: { fr: "Terre & géologie", pt: "Terra & geologia", en: "Earth & geology" },
              desc: { fr: "Observer les roches, les minéraux et les traces du passé.",
                      pt: "Observar rochas, minerais e vestígios do passado.",
                      en: "Observe rocks, minerals and traces of the past." },
              items: [
                ["🌍", "PLANÈTE TERRE", "planeta Terra", "planet Earth"],
                ["🪨", "ROCHE", "rocha", "rock"],
                ["💎", "CRISTAL", "cristal", "crystal"],
                ["🦴", "FOSSILE", "fóssil", "fossil"],
                ["🌋", "VOLCAN", "vulcão", "volcano"],
                ["⛏️", "MINE", "mina", "mine"],
                ["🧭", "BOUSSOLE", "bússola", "compass"] ] }
          ]
        },
        {
          id: "espace", icon: "🚀",
          name: { fr: "Espace & astronomie", pt: "Espaço & astronomia", en: "Space & astronomy" },
          series: [
            { id: "espace", icon: "🪐",
              name: { fr: "Espace & astronomie", pt: "Espaço & astronomia", en: "Space & astronomy" },
              desc: { fr: "Lever les yeux vers le ciel et explorer l'Univers.",
                      pt: "Olhar para o céu e explorar o Universo.",
                      en: "Look up at the sky and explore the Universe." },
              items: [
                ["🌙", "LUNE", "Lua", "Moon"],
                ["🪐", "PLANÈTE", "planeta", "planet"],
                ["⭐", "ÉTOILE", "estrela", "star"],
                ["☄️", "COMÈTE", "cometa", "comet"],
                ["🚀", "FUSÉE", "foguete", "rocket"],
                ["🛰️", "SATELLITE", "satélite", "satellite"],
                ["🔭", "TÉLESCOPE", "telescópio", "telescope"] ] }
          ]
        },
        {
          id: "ecologie", icon: "♻️",
          name: { fr: "Écologie & environnement", pt: "Ecologia & meio ambiente", en: "Ecology & environment" },
          series: [
            { id: "ecologie", icon: "♻️",
              name: { fr: "Protéger la planète", pt: "Proteger o planeta", en: "Protecting the planet" },
              desc: { fr: "Les gestes et les énergies pour préserver l'environnement.",
                      pt: "Os gestos e as energias para preservar o meio ambiente.",
                      en: "Actions and energy sources that protect the environment." },
              items: [
                ["♻️", "RECYCLER", "reciclar", "recycle"],
                ["🗑️", "POUBELLE", "lixeira", "bin"],
                ["💧", "ÉCONOMISER L'EAU", "economizar água", "save water"],
                ["🔆", "ÉNERGIE SOLAIRE", "energia solar", "solar energy"],
                ["🌬️", "ÉNERGIE ÉOLIENNE", "energia eólica", "wind power"],
                ["🌳", "PLANTER UN ARBRE", "plantar uma árvore", "plant a tree"],
                ["🐝", "BIODIVERSITÉ", "biodiversidade", "biodiversity"] ] }
          ]
        }
      ]
    },

    /* 5 ─────────────────────────────────────────────────────────────── */
    {
      id: "fondations", icon: "🔤", color: "#6A1B9A",
      name: { fr: "Fondations", pt: "Fundamentos", en: "Foundations" },
      themes: [
        {
          id: "couleurs", icon: "🎨",
          name: { fr: "Couleurs & nuances", pt: "Cores & tons", en: "Colours & shades" },
          series: [
            { id: "couleurs", icon: "🎨",
              name: { fr: "Couleurs & nuances", pt: "Cores & tons", en: "Colours & shades" },
              desc: { fr: "Nommer les couleurs primaires, secondaires et leurs nuances.",
                      pt: "Nomear as cores primárias, secundárias e seus tons.",
                      en: "Name primary and secondary colours and their shades." },
              items: [
                ["#E53935", "ROUGE", "vermelho", "red"],
                ["#1E88E5", "BLEU", "azul", "blue"],
                ["#FDD835", "JAUNE", "amarelo", "yellow"],
                ["#43A047", "VERT", "verde", "green"],
                ["#FB8C00", "ORANGE", "laranja", "orange"],
                ["#8E24AA", "VIOLET", "roxo", "purple"],
                ["#EC407A", "ROSE", "rosa", "pink"],
                ["#6D4C41", "MARRON", "marrom", "brown"],
                ["#212121", "NOIR", "preto", "black"],
                ["#FFFFFF", "BLANC", "branco", "white"],
                ["#9E9E9E", "GRIS", "cinza", "grey"],
                ["#00ACC1", "TURQUOISE", "turquesa", "turquoise"],
                ["#D7C4A3", "BEIGE", "bege", "beige"],
                ["#7B1F3A", "BORDEAUX", "bordô", "burgundy"],
                ["#C9A227", "DORÉ", "dourado", "gold"] ] }
          ]
        },
        {
          id: "formes", icon: "🔷",
          name: { fr: "Formes & repères spatiaux", pt: "Formas & noções espaciais", en: "Shapes & spatial concepts" },
          series: [
            { id: "formes", icon: "🔷",
              name: { fr: "Les formes", pt: "As formas", en: "Shapes" },
              desc: { fr: "Reconnaître et nommer les formes géométriques.",
                      pt: "Reconhecer e nomear as formas geométricas.",
                      en: "Recognise and name geometric shapes." },
              items: [
                ["shape:circle", "CERCLE", "círculo", "circle"],
                ["shape:square", "CARRÉ", "quadrado", "square"],
                ["shape:triangle", "TRIANGLE", "triângulo", "triangle"],
                ["shape:rectangle", "RECTANGLE", "retângulo", "rectangle"],
                ["shape:rhombus", "LOSANGE", "losango", "rhombus"],
                ["shape:star", "ÉTOILE", "estrela", "star"],
                ["shape:hexagon", "HEXAGONE", "hexágono", "hexagon"] ] },
            { id: "reperes", icon: "➡️",
              name: { fr: "Repères spatiaux", pt: "Noções espaciais", en: "Spatial concepts" },
              desc: { fr: "Se situer et situer les objets dans l'espace.",
                      pt: "Situar-se e situar objetos no espaço.",
                      en: "Locate yourself and objects in space." },
              items: [
                ["⬆️", "EN HAUT", "em cima", "up"],
                ["⬇️", "EN BAS", "embaixo", "down"],
                ["⬅️", "À GAUCHE", "à esquerda", "left"],
                ["➡️", "À DROITE", "à direita", "right"],
                ["🎯", "AU CENTRE", "no centro", "in the centre"],
                ["↔️", "ENTRE", "entre", "between"],
                ["🔄", "AUTOUR", "ao redor", "around"] ] }
          ]
        },
        {
          id: "maths", icon: "🔢",
          name: { fr: "Mathématiques & logique", pt: "Matemática & lógica", en: "Maths & logic" },
          series: [
            { id: "nombres", icon: "🔢",
              name: { fr: "Les nombres de 1 à 15", pt: "Os números de 1 a 15", en: "Numbers 1 to 15" },
              desc: { fr: "Lire, dire et écrire les nombres en trois langues.",
                      pt: "Ler, dizer e escrever os números em três línguas.",
                      en: "Read, say and write numbers in three languages." },
              items: [
                ["txt:1", "UN", "um", "one"],
                ["txt:2", "DEUX", "dois", "two"],
                ["txt:3", "TROIS", "três", "three"],
                ["txt:4", "QUATRE", "quatro", "four"],
                ["txt:5", "CINQ", "cinco", "five"],
                ["txt:6", "SIX", "seis", "six"],
                ["txt:7", "SEPT", "sete", "seven"],
                ["txt:8", "HUIT", "oito", "eight"],
                ["txt:9", "NEUF", "nove", "nine"],
                ["txt:10", "DIX", "dez", "ten"],
                ["txt:11", "ONZE", "onze", "eleven"],
                ["txt:12", "DOUZE", "doze", "twelve"],
                ["txt:13", "TREIZE", "treze", "thirteen"],
                ["txt:14", "QUATORZE", "catorze", "fourteen"],
                ["txt:15", "QUINZE", "quinze", "fifteen"] ] },
            { id: "operations", icon: "➕",
              name: { fr: "Calcul & logique", pt: "Cálculo & lógica", en: "Calculation & logic" },
              desc: { fr: "Les signes des opérations et le raisonnement.",
                      pt: "Os sinais das operações e o raciocínio.",
                      en: "Operation signs and reasoning." },
              items: [
                ["➕", "ADDITION", "adição", "addition"],
                ["➖", "SOUSTRACTION", "subtração", "subtraction"],
                ["✖️", "MULTIPLICATION", "multiplicação", "multiplication"],
                ["➗", "DIVISION", "divisão", "division"],
                ["🟰", "ÉGAL", "igual", "equals"],
                ["🧮", "COMPTER", "contar", "count"],
                ["🧩", "LOGIQUE", "lógica", "logic"] ] }
          ]
        },
        {
          id: "lecture", icon: "📖",
          name: { fr: "Lecture & écriture", pt: "Leitura & escrita", en: "Reading & writing" },
          series: [
            { id: "lecture", icon: "📖",
              name: { fr: "Lecture & écriture", pt: "Leitura & escrita", en: "Reading & writing" },
              desc: { fr: "Le vocabulaire de l'écrit et de la lecture.",
                      pt: "O vocabulário da escrita e da leitura.",
                      en: "The vocabulary of writing and reading." },
              items: [
                ["📖", "LIVRE", "livro", "book"],
                ["👀", "LIRE", "ler", "read"],
                ["✏️", "ÉCRIRE", "escrever", "write"],
                ["🔤", "ALPHABET", "alfabeto", "alphabet"],
                ["📝", "DICTÉE", "ditado", "dictation"],
                ["📰", "JOURNAL", "jornal", "newspaper"],
                ["✉️", "LETTRE", "carta", "letter"] ] }
          ]
        },
        {
          id: "langues", icon: "💬",
          name: { fr: "Langues & communication", pt: "Línguas & comunicação", en: "Languages & communication" },
          series: [
            { id: "politesse", icon: "👋",
              name: { fr: "Mots de politesse", pt: "Palavras de cortesia", en: "Polite words" },
              desc: { fr: "Saluer, remercier et s'excuser en trois langues.",
                      pt: "Cumprimentar, agradecer e pedir desculpas em três línguas.",
                      en: "Greet, thank and apologise in three languages." },
              items: [
                ["👋", "BONJOUR", "bom dia", "good morning"],
                ["🙋", "SALUT", "oi", "hi"],
                ["🫡", "AU REVOIR", "tchau", "goodbye"],
                ["🙏", "MERCI", "obrigado(a)", "thank you"],
                ["🥺", "S'IL TE PLAÎT", "por favor", "please"],
                ["👍", "OUI", "sim", "yes"],
                ["👎", "NON", "não", "no"] ] }
          ]
        }
      ]
    },

    /* 6 ─────────────────────────────────────────────────────────────── */
    {
      id: "sciences", icon: "🔬", color: "#C62828",
      name: { fr: "Sciences & techniques", pt: "Ciências & técnicas", en: "Science & technology" },
      themes: [
        {
          id: "experiences", icon: "🔬",
          name: { fr: "Sciences & expériences", pt: "Ciências & experiências", en: "Science & experiments" },
          series: [
            { id: "labo", icon: "🔬",
              name: { fr: "Le matériel scientifique", pt: "O material científico", en: "Science equipment" },
              desc: { fr: "Observer, mesurer et expérimenter comme un scientifique.",
                      pt: "Observar, medir e experimentar como um cientista.",
                      en: "Observe, measure and experiment like a scientist." },
              items: [
                ["🔬", "MICROSCOPE", "microscópio", "microscope"],
                ["🧪", "TUBE À ESSAI", "tubo de ensaio", "test tube"],
                ["🔍", "LOUPE", "lupa", "magnifying glass"],
                ["⚖️", "BALANCE", "balança", "scales"],
                ["🌡️", "THERMOMÈTRE", "termômetro", "thermometer"],
                ["🧫", "BOÎTE DE PETRI", "placa de Petri", "Petri dish"],
                ["🧲", "AIMANT", "ímã", "magnet"] ] }
          ]
        },
        {
          id: "physique", icon: "⚛️",
          name: { fr: "Physique-chimie", pt: "Física e química", en: "Physics & chemistry" },
          series: [
            { id: "physique", icon: "⚡",
              name: { fr: "États & énergies", pt: "Estados & energias", en: "States & energy" },
              desc: { fr: "Les états de la matière et les formes d'énergie.",
                      pt: "Os estados da matéria e as formas de energia.",
                      en: "States of matter and forms of energy." },
              items: [
                ["🧊", "SOLIDE", "sólido", "solid"],
                ["💧", "LIQUIDE", "líquido", "liquid"],
                ["💨", "GAZ", "gás", "gas"],
                ["🔥", "CHALEUR", "calor", "heat"],
                ["💡", "LUMIÈRE", "luz", "light"],
                ["⚡", "ÉLECTRICITÉ", "eletricidade", "electricity"],
                ["⚛️", "ATOME", "átomo", "atom"] ] }
          ]
        },
        {
          id: "periodique", icon: "🧪",
          name: { fr: "Tableau périodique", pt: "Tabela periódica", en: "Periodic table" },
          series: [
            { id: "elements", icon: "⚛️",
              name: { fr: "Les 15 premiers éléments", pt: "Os 15 primeiros elementos", en: "The first 15 elements" },
              desc: { fr: "Symbole, numéro atomique et masse des premiers éléments.",
                      pt: "Símbolo, número atômico e massa dos primeiros elementos.",
                      en: "Symbol, atomic number and mass of the first elements." },
              items: [
                ["el:1:H:1,008:nm", "HYDROGÈNE", "hidrogênio", "hydrogen"],
                ["el:2:He:4,003:ng", "HÉLIUM", "hélio", "helium"],
                ["el:3:Li:6,94:am", "LITHIUM", "lítio", "lithium"],
                ["el:4:Be:9,012:ae", "BÉRYLLIUM", "berílio", "beryllium"],
                ["el:5:B:10,81:md", "BORE", "boro", "boron"],
                ["el:6:C:12,011:nm", "CARBONE", "carbono", "carbon"],
                ["el:7:N:14,007:nm", "AZOTE", "nitrogênio", "nitrogen"],
                ["el:8:O:15,999:nm", "OXYGÈNE", "oxigênio", "oxygen"],
                ["el:9:F:18,998:ha", "FLUOR", "flúor", "fluorine"],
                ["el:10:Ne:20,180:ng", "NÉON", "neônio", "neon"],
                ["el:11:Na:22,990:am", "SODIUM", "sódio", "sodium"],
                ["el:12:Mg:24,305:ae", "MAGNÉSIUM", "magnésio", "magnesium"],
                ["el:13:Al:26,982:pt", "ALUMINIUM", "alumínio", "aluminium"],
                ["el:14:Si:28,085:md", "SILICIUM", "silício", "silicon"],
                ["el:15:P:30,974:nm", "PHOSPHORE", "fósforo", "phosphorus"] ] },
            { id: "metaux", icon: "🔩",
              name: { fr: "Les métaux de l'atelier", pt: "Os metais da oficina", en: "Workshop metals" },
              desc: { fr: "Les métaux que l'on soude, forge et assemble.",
                      pt: "Os metais que soldamos, forjamos e montamos.",
                      en: "The metals we weld, forge and assemble." },
              items: [
                ["el:26:Fe:55,845:tm", "FER", "ferro", "iron"],
                ["el:29:Cu:63,546:tm", "CUIVRE", "cobre", "copper"],
                ["el:30:Zn:65,38:tm", "ZINC", "zinco", "zinc"],
                ["el:47:Ag:107,87:tm", "ARGENT", "prata", "silver"],
                ["el:50:Sn:118,71:pt", "ÉTAIN", "estanho", "tin"],
                ["el:79:Au:196,97:tm", "OR", "ouro", "gold"],
                ["el:82:Pb:207,2:pt", "PLOMB", "chumbo", "lead"] ] }
          ]
        },
        {
          id: "materiaux", icon: "🧱",
          name: { fr: "Matières & matériaux", pt: "Matérias & materiais", en: "Matter & materials" },
          series: [
            { id: "materiaux", icon: "🧱",
              name: { fr: "Matières & matériaux", pt: "Matérias & materiais", en: "Matter & materials" },
              desc: { fr: "De quoi sont faits les objets qui nous entourent ?",
                      pt: "Do que são feitos os objetos ao nosso redor?",
                      en: "What are the objects around us made of?" },
              items: [
                ["🪵", "BOIS", "madeira", "wood"],
                ["🔩", "MÉTAL", "metal", "metal"],
                ["🧱", "BRIQUE", "tijolo", "brick"],
                ["🪨", "PIERRE", "pedra", "stone"],
                ["🫙", "VERRE", "vidro", "glass"],
                ["📄", "PAPIER", "papel", "paper"],
                ["🧴", "PLASTIQUE", "plástico", "plastic"] ] }
          ]
        },
        {
          id: "numerique", icon: "💻",
          name: { fr: "Numérique & informatique", pt: "Digital & informática", en: "Digital & computing" },
          series: [
            { id: "numerique", icon: "💻",
              name: { fr: "Numérique & informatique", pt: "Digital & informática", en: "Digital & computing" },
              desc: { fr: "Les outils numériques et leur vocabulaire.",
                      pt: "As ferramentas digitais e seu vocabulário.",
                      en: "Digital tools and their vocabulary." },
              items: [
                ["💻", "ORDINATEUR", "computador", "computer"],
                ["⌨️", "CLAVIER", "teclado", "keyboard"],
                ["🖱️", "SOURIS", "mouse", "mouse"],
                ["🖨️", "IMPRIMANTE", "impressora", "printer"],
                ["📱", "SMARTPHONE", "celular", "smartphone"],
                ["🌐", "INTERNET", "internet", "internet"],
                ["🤖", "ROBOT", "robô", "robot"] ] }
          ]
        },
        {
          id: "architecture", icon: "🏗️",
          name: { fr: "Architecture & construction", pt: "Arquitetura & construção", en: "Architecture & building" },
          series: [
            { id: "construction", icon: "🏗️",
              name: { fr: "Architecture & construction", pt: "Arquitetura & construção", en: "Architecture & building" },
              desc: { fr: "Les bâtiments, les ouvrages et les engins du chantier.",
                      pt: "Os edifícios, as obras e as máquinas do canteiro.",
                      en: "Buildings, structures and site machinery." },
              items: [
                ["🏠", "MAISON", "casa", "house"],
                ["🏢", "IMMEUBLE", "prédio", "block of flats"],
                ["🏗️", "GRUE", "guindaste", "crane"],
                ["🌉", "PONT", "ponte", "bridge"],
                ["🛖", "CABANE", "cabana", "hut"],
                ["⛺", "TENTE", "barraca", "tent"],
                ["🏭", "USINE", "fábrica", "factory"] ] }
          ]
        },
        {
          id: "arts", icon: "🖌️",
          name: { fr: "Arts visuels", pt: "Artes visuais", en: "Visual arts" },
          series: [
            { id: "arts", icon: "🎨",
              name: { fr: "Arts visuels", pt: "Artes visuais", en: "Visual arts" },
              desc: { fr: "Les outils et les pratiques pour créer.",
                      pt: "As ferramentas e as práticas para criar.",
                      en: "Tools and practices for creating." },
              items: [
                ["🎨", "PALETTE", "paleta", "palette"],
                ["🖌️", "PINCEAU", "pincel", "paintbrush"],
                ["🖼️", "TABLEAU", "quadro", "painting"],
                ["🗿", "SCULPTURE", "escultura", "sculpture"],
                ["📷", "PHOTOGRAPHIE", "fotografia", "photography"],
                ["✂️", "COLLAGE", "colagem", "collage"],
                ["🎭", "THÉÂTRE", "teatro", "theatre"] ] }
          ]
        },
        {
          id: "musique", icon: "🎵",
          name: { fr: "Musique & sons", pt: "Música & sons", en: "Music & sounds" },
          series: [
            { id: "musique", icon: "🎸",
              name: { fr: "Instruments de musique", pt: "Instrumentos musicais", en: "Musical instruments" },
              desc: { fr: "Écouter, reconnaître et nommer les instruments.",
                      pt: "Escutar, reconhecer e nomear os instrumentos.",
                      en: "Listen to, recognise and name instruments." },
              items: [
                ["🎸", "GUITARE", "violão", "guitar"],
                ["🎹", "PIANO", "piano", "piano"],
                ["🥁", "TAMBOUR", "tambor", "drum"],
                ["🎺", "TROMPETTE", "trompete", "trumpet"],
                ["🎻", "VIOLON", "violino", "violin"],
                ["🪇", "MARACAS", "maracas", "maracas"],
                ["🎤", "CHANTER", "cantar", "sing"] ] }
          ]
        },
        {
          id: "sport", icon: "⚽",
          name: { fr: "Sport & motricité", pt: "Esporte & motricidade", en: "Sport & movement" },
          series: [
            { id: "sport", icon: "⚽",
              name: { fr: "Sport & motricité", pt: "Esporte & motricidade", en: "Sport & movement" },
              desc: { fr: "Bouger, courir, sauter : les sports et les gestes.",
                      pt: "Mexer-se, correr, pular: os esportes e os movimentos.",
                      en: "Move, run, jump: sports and movements." },
              items: [
                ["⚽", "FOOTBALL", "futebol", "football"],
                ["🏀", "BASKET-BALL", "basquete", "basketball"],
                ["🏊", "NATATION", "natação", "swimming"],
                ["🏃", "COURSE", "corrida", "running"],
                ["🤸", "GYMNASTIQUE", "ginástica", "gymnastics"],
                ["🚴", "CYCLISME", "ciclismo", "cycling"],
                ["🥋", "JUDO", "judô", "judo"] ] }
          ]
        }
      ]
    }
  ]
};

if (typeof module !== "undefined") module.exports = PLQ_DATA;
