export const CATEGORIES = [
  'Hero',
  'Heroine',
  'Comedian',
  'Director',
  'Music Director',
  'Villain',
  'Character Artist'
];

export const CATEGORY_STYLES = {
  Hero: { color: '#f5c542', bg: '#3b1c0a', badge: 'HERO' },
  Heroine: { color: '#ff6b9d', bg: '#3a0d22', badge: 'HEROINE' },
  Comedian: { color: '#38d9a9', bg: '#0b2e26', badge: 'COMEDIAN' },
  Director: { color: '#60a5fa', bg: '#0c213d', badge: 'DIRECTOR' },
  'Music Director': { color: '#c084fc', bg: '#26103d', badge: 'MUSIC' },
  Villain: { color: '#f87171', bg: '#3b0b0b', badge: 'VILLAIN' },
  'Character Artist': { color: '#fb923c', bg: '#381a08', badge: 'CHARACTER' }
};

export const CHARACTERS = [
  // HEROES (22)
  { id: 'chiranjeevi', name: 'Chiranjeevi', category: 'Hero', tagline: 'Megastar', era: '80s–Present', accent: '#f59e0b' },
  { id: 'balakrishna', name: 'Nandamuri Balakrishna', category: 'Hero', tagline: 'Nata Simham', era: '80s–Present', accent: '#eab308' },
  { id: 'nagarjuna', name: 'Nagarjuna', category: 'Hero', tagline: 'King', era: '80s–Present', accent: '#f5c542' },
  { id: 'venkatesh', name: 'Venkatesh', category: 'Hero', tagline: 'Victory', era: '80s–Present', accent: '#fbbf24' },
  { id: 'pawan-kalyan', name: 'Pawan Kalyan', category: 'Hero', tagline: 'Power Star', era: '90s–Present', accent: '#ef4444' },
  { id: 'mahesh-babu', name: 'Mahesh Babu', category: 'Hero', tagline: 'Superstar', era: '90s–Present', accent: '#38bdf8' },
  { id: 'jr-ntr', name: 'Jr NTR', category: 'Hero', tagline: 'Young Tiger', era: '2000s–Present', accent: '#f97316' },
  { id: 'ram-charan', name: 'Ram Charan', category: 'Hero', tagline: 'Mega Power Star', era: '2000s–Present', accent: '#f59e0b' },
  { id: 'prabhas', name: 'Prabhas', category: 'Hero', tagline: 'Rebel Star', era: '2000s–Present', accent: '#dc2626' },
  { id: 'allu-arjun', name: 'Allu Arjun', category: 'Hero', tagline: 'Icon Star', era: '2000s–Present', accent: '#fb923c' },
  { id: 'ravi-teja', name: 'Ravi Teja', category: 'Hero', tagline: 'Mass Maharaja', era: '90s–Present', accent: '#facc15' },
  { id: 'nani', name: 'Nani', category: 'Hero', tagline: 'Natural Star', era: '2000s–Present', accent: '#34d399' },
  { id: 'vijay-deverakonda', name: 'Vijay Deverakonda', category: 'Hero', tagline: 'Rowdy', era: '2010s–Present', accent: '#f43f5e' },
  { id: 'ram-pothineni', name: 'Ram Pothineni', category: 'Hero', tagline: 'Ustaad', era: '2000s–Present', accent: '#fb7185' },
  { id: 'nithiin', name: 'Nithiin', category: 'Hero', tagline: 'Youth Star', era: '2000s–Present', accent: '#60a5fa' },
  { id: 'naga-chaitanya', name: 'Naga Chaitanya', category: 'Hero', tagline: 'Yuva Samrat', era: '2000s–Present', accent: '#a78bfa' },
  { id: 'sharwanand', name: 'Sharwanand', category: 'Hero', tagline: 'Versatile Star', era: '2000s–Present', accent: '#2dd4bf' },
  { id: 'siddharth', name: 'Siddharth', category: 'Hero', tagline: 'Lover Boy', era: '2000s–Present', accent: '#38bdf8' },
  { id: 'rana-daggubati', name: 'Rana Daggubati', category: 'Hero', tagline: 'Bhallaladeva', era: '2010s–Present', accent: '#b91c1c' },
  { id: 'naveen-polishetty', name: 'Naveen Polishetty', category: 'Hero', tagline: 'Jathi Ratnam', era: '2010s–Present', accent: '#10b981' },
  { id: 'adivi-sesh', name: 'Adivi Sesh', category: 'Hero', tagline: 'Thriller Specialist', era: '2010s–Present', accent: '#818cf8' },
  { id: 'vishwak-sen', name: 'Vishwak Sen', category: 'Hero', tagline: 'Mass Ka Das', era: '2010s–Present', accent: '#f97316' },

  // HEROINES (16)
  { id: 'samantha', name: 'Samantha', category: 'Heroine', tagline: 'Queen of TFI', era: '2010s–Present', accent: '#f472b6' },
  { id: 'kajal-aggarwal', name: 'Kajal Aggarwal', category: 'Heroine', tagline: 'Chandamama', era: '2000s–Present', accent: '#ec4899' },
  { id: 'anushka-shetty', name: 'Anushka Shetty', category: 'Heroine', tagline: 'Sweety · Devasena', era: '2000s–Present', accent: '#fb7185' },
  { id: 'tamannaah', name: 'Tamannaah', category: 'Heroine', tagline: 'Milky Beauty', era: '2000s–Present', accent: '#f9a8d4' },
  { id: 'pooja-hegde', name: 'Pooja Hegde', category: 'Heroine', tagline: 'Butta Bomma', era: '2010s–Present', accent: '#f43f5e' },
  { id: 'rashmika', name: 'Rashmika Mandanna', category: 'Heroine', tagline: 'Srivalli', era: '2010s–Present', accent: '#fb923c' },
  { id: 'sai-pallavi', name: 'Sai Pallavi', category: 'Heroine', tagline: 'Rowdy Baby', era: '2010s–Present', accent: '#e879f9' },
  { id: 'keerthy-suresh', name: 'Keerthy Suresh', category: 'Heroine', tagline: 'Mahanati', era: '2010s–Present', accent: '#facc15' },
  { id: 'shruti-haasan', name: 'Shruti Haasan', category: 'Heroine', tagline: 'Gabbar Girl', era: '2010s–Present', accent: '#ef4444' },
  { id: 'ileana', name: 'Ileana D\'Cruz', category: 'Heroine', tagline: 'Pokiri Icon', era: '2000s–2010s', accent: '#fbbf24' },
  { id: 'trisha', name: 'Trisha Krishnan', category: 'Heroine', tagline: 'Evergreen Charm', era: '2000s–Present', accent: '#c084fc' },
  { id: 'nayanthara', name: 'Nayanthara', category: 'Heroine', tagline: 'Lady Superstar', era: '2000s–Present', accent: '#f472b6' },
  { id: 'rakul-preet', name: 'Rakul Preet Singh', category: 'Heroine', tagline: 'Sarrainodu Star', era: '2010s–Present', accent: '#fb7185' },
  { id: 'sreeleela', name: 'Sreeleela', category: 'Heroine', tagline: 'Dancing Sensation', era: '2020s–Present', accent: '#ec4899' },
  { id: 'mrunal-thakur', name: 'Mrunal Thakur', category: 'Heroine', tagline: 'Sita Mahalakshmi', era: '2020s–Present', accent: '#f59e0b' },
  { id: 'genelia', name: 'Genelia D\'Souza', category: 'Heroine', tagline: 'Haasini', era: '2000s–2010s', accent: '#34d399' },

  // COMEDIANS (11)
  { id: 'brahmi', name: 'Brahmanandam', category: 'Comedian', tagline: 'Hasya Brahma', era: '80s–Present', accent: '#10b981' },
  { id: 'sunil', name: 'Sunil', category: 'Comedian', tagline: 'Comedy & Character Icon', era: '2000s–Present', accent: '#34d399' },
  { id: 'ali', name: 'Ali', category: 'Comedian', tagline: 'Bava · Evergreen Comic', era: '80s–Present', accent: '#2dd4bf' },
  { id: 'vennela-kishore', name: 'Vennela Kishore', category: 'Comedian', tagline: 'Deadpan King', era: '2000s–Present', accent: '#14b8a6' },
  { id: 'priyadarshi', name: 'Priyadarshi', category: 'Comedian', tagline: 'Pelli Choopulu Star', era: '2010s–Present', accent: '#22c55e' },
  { id: 'rahul-ramakrishna', name: 'Rahul Ramakrishna', category: 'Comedian', tagline: 'Arjun Reddy Buddy', era: '2010s–Present', accent: '#4ade80' },
  { id: 'ms-narayana', name: 'MS Narayana', category: 'Comedian', tagline: 'Fire Star Salmon Raju', era: '90s–2010s', accent: '#059669' },
  { id: 'venu-madhav', name: 'Venu Madhav', category: 'Comedian', tagline: 'Nalla Balu', era: '90s–2010s', accent: '#10b981' },
  { id: 'raghu-babu', name: 'Raghu Babu', category: 'Comedian', tagline: 'Expression Master', era: '90s–Present', accent: '#38d9a9' },
  { id: 'satya', name: 'Satya', category: 'Comedian', tagline: 'Mathu Vadalara Star', era: '2010s–Present', accent: '#2dd4bf' },
  { id: 'saptagiri', name: 'Saptagiri', category: 'Comedian', tagline: 'Mini Brahmanandam', era: '2010s–Present', accent: '#34d399' },

  // DIRECTORS (14)
  { id: 'ss-rajamouli', name: 'SS Rajamouli', category: 'Director', tagline: 'Jakkanna', era: '2000s–Present', accent: '#3b82f6' },
  { id: 'trivikram', name: 'Trivikram Srinivas', category: 'Director', tagline: 'Guruji · Wizard of Words', era: '2000s–Present', accent: '#60a5fa' },
  { id: 'puri-jagannadh', name: 'Puri Jagannadh', category: 'Director', tagline: 'Mass Maverick', era: '2000s–Present', accent: '#2563eb' },
  { id: 'sukumar', name: 'Sukumar', category: 'Director', tagline: 'Mastermind', era: '2000s–Present', accent: '#38bdf8' },
  { id: 'koratala-siva', name: 'Koratala Siva', category: 'Director', tagline: 'Social Blockbuster', era: '2010s–Present', accent: '#818cf8' },
  { id: 'boyapati-srinu', name: 'Boyapati Srinu', category: 'Director', tagline: 'Mass Action King', era: '2000s–Present', accent: '#ef4444' },
  { id: 'sekhar-kammula', name: 'Sekhar Kammula', category: 'Director', tagline: 'Feel-Good Maestro', era: '2000s–Present', accent: '#2dd4bf' },
  { id: 'sandeep-vanga', name: 'Sandeep Reddy Vanga', category: 'Director', tagline: 'Raw & Unfiltered', era: '2010s–Present', accent: '#f43f5e' },
  { id: 'nag-ashwin', name: 'Nag Ashwin', category: 'Director', tagline: 'Visionary', era: '2010s–Present', accent: '#a78bfa' },
  { id: 'tharun-bhascker', name: 'Tharun Bhascker', category: 'Director', tagline: 'New Wave Pioneer', era: '2010s–Present', accent: '#34d399' },
  { id: 'anil-ravipudi', name: 'Anil Ravipudi', category: 'Director', tagline: 'F2 Fun Machine', era: '2010s–Present', accent: '#fbbf24' },
  { id: 'srinu-vaitla', name: 'Srinu Vaitla', category: 'Director', tagline: 'Comedy Action King', era: '2000s–Present', accent: '#60a5fa' },
  { id: 'vv-vinayak', name: 'VV Vinayak', category: 'Director', tagline: 'Mass Entertainer', era: '2000s–Present', accent: '#f97316' },
  { id: 'vamsi-paidipally', name: 'Vamsi Paidipally', category: 'Director', tagline: 'Oopiri & Maharshi', era: '2000s–Present', accent: '#38bdf8' },

  // MUSIC DIRECTORS (7)
  { id: 'devi-sri-prasad', name: 'Devi Sri Prasad', category: 'Music Director', tagline: 'Rockstar DSP', era: '90s–Present', accent: '#a855f7' },
  { id: 'ss-thaman', name: 'SS Thaman', category: 'Music Director', tagline: 'Bass King', era: '2000s–Present', accent: '#c084fc' },
  { id: 'mm-keeravani', name: 'MM Keeravani', category: 'Music Director', tagline: 'Oscar Maestro', era: '90s–Present', accent: '#eab308' },
  { id: 'mani-sharma', name: 'Mani Sharma', category: 'Music Director', tagline: 'Melody Brahma', era: '90s–Present', accent: '#8b5cf6' },
  { id: 'mickey-j-meyer', name: 'Mickey J Meyer', category: 'Music Director', tagline: 'Soulful Melodies', era: '2000s–Present', accent: '#d946ef' },
  { id: 'anirudh', name: 'Anirudh Ravichander', category: 'Music Director', tagline: 'Rockstar Anirudh', era: '2010s–Present', accent: '#ec4899' },
  { id: 'hesham', name: 'Hesham Abdul Wahab', category: 'Music Director', tagline: 'Hi Nanna & Kushi', era: '2020s–Present', accent: '#c084fc' },

  // VILLAINS (7)
  { id: 'prakash-raj', name: 'Prakash Raj', category: 'Villain', tagline: 'Versatile Titan', era: '90s–Present', accent: '#ef4444' },
  { id: 'kota-srinivas-rao', name: 'Kota Srinivas Rao', category: 'Villain', tagline: 'Dialogue Legend', era: '80s–2010s', accent: '#dc2626' },
  { id: 'jagapathi-babu', name: 'Jagapathi Babu', category: 'Villain', tagline: 'Family Hero to Menace', era: '90s–Present', accent: '#f87171' },
  { id: 'sonu-sood', name: 'Sonu Sood', category: 'Villain', tagline: 'Pasupathi', era: '2000s–Present', accent: '#b91c1c' },
  { id: 'mukesh-rishi', name: 'Mukesh Rishi', category: 'Villain', tagline: 'Bhikshu Yadav', era: '90s–Present', accent: '#ef4444' },
  { id: 'jaya-prakash-reddy', name: 'Jaya Prakash Reddy', category: 'Villain', tagline: 'Samarasimha Icon', era: '90s–2010s', accent: '#dc2626' },
  { id: 'sj-suryah', name: 'SJ Suryah', category: 'Villain', tagline: 'Spyder & Saripodhaa', era: '2000s–Present', accent: '#f43f5e' },

  // CHARACTER ARTISTS (7)
  { id: 'tanikella-bharani', name: 'Tanikella Bharani', category: 'Character Artist', tagline: 'Soul of Telugu Cinema', era: '80s–Present', accent: '#fb923c' },
  { id: 'rao-ramesh', name: 'Rao Ramesh', category: 'Character Artist', tagline: 'Voice & Nuance King', era: '2000s–Present', accent: '#f97316' },
  { id: 'nassar', name: 'Nassar', category: 'Character Artist', tagline: 'Bijjaladeva', era: '80s–Present', accent: '#ea580c' },
  { id: 'murali-sharma', name: 'Murali Sharma', category: 'Character Artist', tagline: 'Valmiki · Ala Vaikunthapurramuloo', era: '2000s–Present', accent: '#fb923c' },
  { id: 'ramya-krishnan', name: 'Ramya Krishnan', category: 'Character Artist', tagline: 'Sivagami', era: '80s–Present', accent: '#f59e0b' },
  { id: 'rohini', name: 'Rohini', category: 'Character Artist', tagline: 'Mother of TFI', era: '80s–Present', accent: '#fdba74' },
  { id: 'rajendra-prasad', name: 'Rajendra Prasad', category: 'Character Artist', tagline: 'Nata Kireeti', era: '80s–Present', accent: '#f59e0b' }
];

// Curated Telugu Cinema Filmography Graph (100+ iconic films)
export const MOVIES = [
  { title: 'Baahubali: The Beginning', year: 2015, people: ['prabhas', 'rana-daggubati', 'anushka-shetty', 'tamannaah', 'ramya-krishnan', 'nassar', 'rohini', 'ss-rajamouli', 'mm-keeravani', 'tanikella-bharani'] },
  { title: 'Baahubali 2: The Conclusion', year: 2017, people: ['prabhas', 'rana-daggubati', 'anushka-shetty', 'tamannaah', 'ramya-krishnan', 'nassar', 'rohini', 'ss-rajamouli', 'mm-keeravani', 'tanikella-bharani'] },
  { title: 'RRR', year: 2022, people: ['jr-ntr', 'ram-charan', 'ss-rajamouli', 'mm-keeravani'] },
  { title: 'Kalki 2898 AD', year: 2024, people: ['prabhas', 'nag-ashwin', 'vijay-deverakonda', 'dulquer', 'mrunal-thakur', 'rajendra-prasad', 'ss-rajamouli', 'ram-gopal-varma', 'brahmi'] },
  { title: 'Pushpa: The Rise', year: 2021, people: ['allu-arjun', 'rashmika', 'samantha', 'sukumar', 'devi-sri-prasad', 'sunil', 'rao-ramesh', 'ajay'] },
  { title: 'Pushpa 2: The Rule', year: 2024, people: ['allu-arjun', 'rashmika', 'sukumar', 'devi-sri-prasad', 'sunil', 'rao-ramesh', 'jagapathi-babu'] },
  { title: 'Pokiri', year: 2006, people: ['mahesh-babu', 'ileana', 'puri-jagannadh', 'mani-sharma', 'prakash-raj', 'brahmi', 'ali', 'nassar', 'venu-madhav', 'kota-srinivas-rao'] },
  { title: 'Athadu', year: 2005, people: ['mahesh-babu', 'trisha', 'trivikram', 'mani-sharma', 'prakash-raj', 'sonu-sood', 'kota-srinivas-rao', 'brahmi', 'sunil', 'tanikella-bharani', 'nassar'] },
  { title: 'Khaleja', year: 2010, people: ['mahesh-babu', 'anushka-shetty', 'trivikram', 'mani-sharma', 'prakash-raj', 'brahmi', 'sunil', 'ali', 'tanikella-bharani', 'rao-ramesh'] },
  { title: 'Dookudu', year: 2011, people: ['mahesh-babu', 'samantha', 'srinu-vaitla', 'ss-thaman', 'prakash-raj', 'sonu-sood', 'brahmi', 'ms-narayana', 'kota-srinivas-rao', 'tanikella-bharani', 'vennela-kishore'] },
  { title: 'Businessman', year: 2012, people: ['mahesh-babu', 'kajal-aggarwal', 'puri-jagannadh', 'ss-thaman', 'prakash-raj', 'brahmi', 'nassar'] },
  { title: 'Seethamma Vakitlo Sirimalle Chettu', year: 2013, people: ['venkatesh', 'mahesh-babu', 'samantha', 'anjali', 'prakash-raj', 'rao-ramesh', 'rohini', 'kota-srinivas-rao', 'mickey-j-meyer', 'tanikella-bharani'] },
  { title: 'Srimanthudu', year: 2015, people: ['mahesh-babu', 'shruti-haasan', 'koratala-siva', 'devi-sri-prasad', 'jagapathi-babu', 'rajendra-prasad', 'ali', 'vennela-kishore', 'mukesh-rishi'] },
  { title: 'Bharat Ane Nenu', year: 2018, people: ['mahesh-babu', 'koratala-siva', 'devi-sri-prasad', 'prakash-raj', 'rao-ramesh', 'posani', 'brahmi'] },
  { title: 'Maharshi', year: 2019, people: ['mahesh-babu', 'pooja-hegde', 'vamsi-paidipally', 'devi-sri-prasad', 'jagapathi-babu', 'prakash-raj', 'rao-ramesh', 'vennela-kishore', 'tanikella-bharani'] },
  { title: 'Guntur Kaaram', year: 2024, people: ['mahesh-babu', 'sreeleela', 'trivikram', 'ss-thaman', 'prakash-raj', 'ramya-krishnan', 'jagapathi-babu', 'rao-ramesh', 'sunil', 'vennela-kishore', 'murali-sharma'] },
  { title: 'Ala Vaikunthapurramuloo', year: 2020, people: ['allu-arjun', 'pooja-hegde', 'trivikram', 'ss-thaman', 'murali-sharma', 'rao-ramesh', 'sunil', 'vennela-kishore', 'rajendra-prasad', 'rohini'] },
  { title: 'Julayi', year: 2012, people: ['allu-arjun', 'ileana', 'trivikram', 'devi-sri-prasad', 'sonu-sood', 'rajendra-prasad', 'brahmi', 'tanikella-bharani', 'kota-srinivas-rao', 'rao-ramesh'] },
  { title: 'S/O Satyamurthy', year: 2015, people: ['allu-arjun', 'samantha', 'trivikram', 'devi-sri-prasad', 'prakash-raj', 'rajendra-prasad', 'brahmi', 'ali', 'vennela-kishore', 'rao-ramesh'] },
  { title: 'Race Gurram', year: 2014, people: ['allu-arjun', 'shruti-haasan', 'ss-thaman', 'brahmi', 'prakash-raj', 'ali', 'ms-narayana', 'mukesh-rishi', 'tanikella-bharani'] },
  { title: 'Sarrainodu', year: 2016, people: ['allu-arjun', 'rakul-preet', 'boyapati-srinu', 'ss-thaman', 'brahmi', 'srikanth', 'jayaprakash'] },
  { title: 'Arya', year: 2004, people: ['allu-arjun', 'sukumar', 'devi-sri-prasad', 'sunil', 'venu-madhav', 'rajan-p-dev'] },
  { title: 'Arya 2', year: 2009, people: ['allu-arjun', 'kajal-aggarwal', 'sukumar', 'devi-sri-prasad', 'brahmi', 'mukesh-rishi', 'shraddha-das'] },
  { title: 'DJ: Duvvada Jagannadham', year: 2017, people: ['allu-arjun', 'pooja-hegde', 'devi-sri-prasad', 'rao-ramesh', 'vennela-kishore', 'tanikella-bharani', 'murali-sharma'] },
  { title: 'Magadheera', year: 2009, people: ['ram-charan', 'kajal-aggarwal', 'ss-rajamouli', 'mm-keeravani', 'sunil', 'brahmi', 'chiranjeevi', 'rao-ramesh', 'mumaith'] },
  { title: 'Rangasthalam', year: 2018, people: ['ram-charan', 'samantha', 'sukumar', 'devi-sri-prasad', 'jagapathi-babu', 'prakash-raj', 'rohini', 'brahmaji'] },
  { title: 'Dhruva', year: 2016, people: ['ram-charan', 'rakul-preet', 'nassar', 'posani'] },
  { title: 'Yevadu', year: 2014, people: ['ram-charan', 'shruti-haasan', 'kajal-aggarwal', 'allu-arjun', 'vamsi-paidipally', 'devi-sri-prasad', 'brahmi', 'kota-srinivas-rao', 'jaya-prakash-reddy'] },
  { title: 'Orange', year: 2010, people: ['ram-charan', 'genelia', 'prakash-raj', 'brahmi', 'vennela-kishore', 'sanjay-swaroop'] },
  { title: 'Eega', year: 2012, people: ['nani', 'samantha', 'ss-rajamouli', 'mm-keeravani'] },
  { title: 'Jersey', year: 2019, people: ['nani', 'anirudh', 'rao-ramesh', 'satyaraj'] },
  { title: 'Hi Nanna', year: 2023, people: ['nani', 'mrunal-thakur', 'hesham', 'priyadarshi', 'shruti-haasan', 'jayaram'] },
  { title: 'Dasara', year: 2023, people: ['nani', 'keerthy-suresh', 'sai-kumar'] },
  { title: 'Bhale Bhale Magadivoy', year: 2015, people: ['nani', 'murali-sharma', 'vennela-kishore', 'naresh'] },
  { title: 'Ninnu Kori', year: 2017, people: ['nani', 'murali-sharma', 'tanikella-bharani'] },
  { title: 'Shyam Singha Roy', year: 2021, people: ['nani', 'sai-pallavi', 'mickey-j-meyer', 'murali-sharma', 'rahul-ramakrishna'] },
  { title: 'Saripodhaa Sanivaaram', year: 2024, people: ['nani', 'sj-suryah', 'murali-sharma', 'sai-kumar'] },
  { title: 'Attarintiki Daredi', year: 2013, people: ['pawan-kalyan', 'samantha', 'trivikram', 'devi-sri-prasad', 'brahmi', 'kota-srinivas-rao', 'rao-ramesh', 'ali', 'ms-narayana', 'mukesh-rishi', 'boman-irani'] },
  { title: 'Gabbar Singh', year: 2012, people: ['pawan-kalyan', 'shruti-haasan', 'devi-sri-prasad', 'brahmi', 'ali', 'tanikella-bharani', 'kota-srinivas-rao', 'rao-ramesh', 'ajay'] },
  { title: 'Jalsa', year: 2008, people: ['pawan-kalyan', 'ileana', 'trivikram', 'devi-sri-prasad', 'prakash-raj', 'brahmi', 'sunil', 'ali', 'tanikella-bharani', 'mukesh-rishi'] },
  { title: 'Kushi', year: 2001, people: ['pawan-kalyan', 'sj-suryah', 'mani-sharma', 'ali', 'nassar', 'vijayakumar'] },
  { title: 'Tholi Prema', year: 1998, people: ['pawan-kalyan', 'ali', 'nassar', 'venu-madhav'] },
  { title: 'Bheemla Nayak', year: 2022, people: ['pawan-kalyan', 'rana-daggubati', 'trivikram', 'ss-thaman', 'murali-sharma', 'rao-ramesh', 'tanikella-bharani'] },
  { title: 'Aravinda Sametha', year: 2018, people: ['jr-ntr', 'pooja-hegde', 'trivikram', 'ss-thaman', 'jagapathi-babu', 'rao-ramesh', 'sunil', 'brahmaji'] },
  { title: 'Janatha Garage', year: 2016, people: ['jr-ntr', 'samantha', 'koratala-siva', 'devi-sri-prasad', 'mohanlal', 'rahman', 'brahmaji'] },
  { title: 'Temper', year: 2015, people: ['jr-ntr', 'kajal-aggarwal', 'puri-jagannadh', 'prakash-raj', 'ali', 'tanikella-bharani', 'posani', 'vennela-kishore'] },
  { title: 'Simhadri', year: 2003, people: ['jr-ntr', 'ss-rajamouli', 'mm-keeravani', 'mukesh-rishi', 'nassar', 'brahmi', 'venu-madhav'] },
  { title: 'Yamadonga', year: 2007, people: ['jr-ntr', 'ss-rajamouli', 'mm-keeravani', 'mohan-babu', 'ali', 'ms-narayana', 'raghu-babu'] },
  { title: 'Devara: Part 1', year: 2024, people: ['jr-ntr', 'koratala-siva', 'anirudh', 'prakash-raj', 'srikanth', 'murali-sharma'] },
  { title: 'Brindavanam', year: 2010, people: ['jr-ntr', 'kajal-aggarwal', 'samantha', 'vamsi-paidipally', 'ss-thaman', 'prakash-raj', 'kota-srinivas-rao', 'brahmi', 'venu-madhav', 'tanikella-bharani'] },
  { title: 'Adhurs', year: 2010, people: ['jr-ntr', 'nayanthara', 'vv-vinayak', 'devi-sri-prasad', 'brahmi', 'ms-narayana', 'tanikella-bharani', 'raghu-babu', 'nassar'] },
  { title: 'Mirchi', year: 2013, people: ['prabhas', 'anushka-shetty', 'koratala-siva', 'devi-sri-prasad', 'brahmi', 'satyaraj', 'nadiya', 'raghu-babu'] },
  { title: 'Chatrapathi', year: 2005, people: ['prabhas', 'shriya', 'ss-rajamouli', 'mm-keeravani', 'kota-srinivas-rao', 'pradeep-rawat', 'venu-madhav'] },
  { title: 'Darling', year: 2010, people: ['prabhas', 'kajal-aggarwal', 'prabhu', 'mukesh-rishi', 'ms-narayana', 'kota-srinivas-rao'] },
  { title: 'Mr. Perfect', year: 2011, people: ['prabhas', 'kajal-aggarwal', 'prakash-raj', 'devi-sri-prasad', 'brahmi', 'murali-sharma', 'raghu-babu'] },
  { title: 'Varsham', year: 2004, people: ['prabhas', 'trisha', 'gopichand', 'devi-sri-prasad', 'prakash-raj', 'sunil', 'ms-narayana'] },
  { title: 'Salaar', year: 2023, people: ['prabhas', 'jagapathi-babu', 'shruti-haasan', 'prithviraj'] },
  { title: 'Khaidi No. 150', year: 2017, people: ['chiranjeevi', 'kajal-aggarwal', 'vv-vinayak', 'devi-sri-prasad', 'brahmi', 'ali', 'posani', 'raghu-babu'] },
  { title: 'Indra', year: 2002, people: ['chiranjeevi', 'mani-sharma', 'prakash-raj', 'mukesh-rishi', 'sunil', 'brahmi', 'tanikella-bharani'] },
  { title: 'Tagore', year: 2003, people: ['chiranjeevi', 'vv-vinayak', 'mani-sharma', 'prakash-raj', 'sunil', 'kota-srinivas-rao', 'ms-narayana'] },
  { title: 'Shankar Dada MBBS', year: 2004, people: ['chiranjeevi', 'devi-sri-prasad', 'srikanth', 'paresh-rawal', 'rohini'] },
  { title: 'Waltair Veerayya', year: 2023, people: ['chiranjeevi', 'ravi-teja', 'shruti-haasan', 'devi-sri-prasad', 'prakash-raj', 'rajendra-prasad', 'vennela-kishore'] },
  { title: 'Akhanda', year: 2021, people: ['balakrishna', 'boyapati-srinu', 'ss-thaman', 'jagapathi-babu', 'srikanth'] },
  { title: 'Legend', year: 2014, people: ['balakrishna', 'boyapati-srinu', 'devi-sri-prasad', 'jagapathi-babu', 'brahmi', 'suhasini'] },
  { title: 'Simha', year: 2010, people: ['balakrishna', 'nayanthara', 'boyapati-srinu', 'kota-srinivas-rao', 'brahmi', 'ali'] },
  { title: 'Narasimha Naidu', year: 2001, people: ['balakrishna', 'mani-sharma', 'jaya-prakash-reddy', 'mukesh-rishi', 'brahmi', 'tanikella-bharani'] },
  { title: 'Bhagavanth Kesari', year: 2023, people: ['balakrishna', 'kajal-aggarwal', 'sreeleela', 'anil-ravipudi', 'ss-thaman'] },
  { title: 'Manam', year: 2014, people: ['nagarjuna', 'naga-chaitanya', 'samantha', 'shriya', 'brahmi', 'ali', 'ms-narayana', 'rohini'] },
  { title: 'Oopiri', year: 2016, people: ['nagarjuna', 'tamannaah', 'vamsi-paidipally', 'prakash-raj', 'ali', 'jaya-prakash-reddy'] },
  { title: 'Soggade Chinni Nayana', year: 2016, people: ['nagarjuna', 'ramya-krishnan', 'brahmi', 'nassar', 'vennela-kishore'] },
  { title: 'Shiva', year: 1989, people: ['nagarjuna', 'tanikella-bharani', 'kota-srinivas-rao'] },
  { title: 'Nuvvu Naaku Nachav', year: 2001, people: ['venkatesh', 'trivikram', 'sunil', 'brahmi', 'prakash-raj', 'tanikella-bharani', 'ms-narayana'] },
  { title: 'Malliswari', year: 2004, people: ['venkatesh', 'trivikram', 'sunil', 'brahmi', 'kota-srinivas-rao', 'tanikella-bharani'] },
  { title: 'F2: Fun and Frustration', year: 2019, people: ['venkatesh', 'tamannaah', 'anil-ravipudi', 'devi-sri-prasad', 'prakash-raj', 'rajendra-prasad', 'vennela-kishore', 'priyadarshi', 'raghu-babu'] },
  { title: 'Drushyam', year: 2014, people: ['venkatesh', 'nassar', 'rohini', 'saptagiri'] },
  { title: 'Kick', year: 2009, people: ['ravi-teja', 'ileana', 'ss-thaman', 'brahmi', 'ali', 'venu-madhav', 'kota-srinivas-rao'] },
  { title: 'Vikramarkudu', year: 2006, people: ['ravi-teja', 'anushka-shetty', 'ss-rajamouli', 'mm-keeravani', 'brahmi', 'prakash-raj', 'ali'] },
  { title: 'Idiot', year: 2002, people: ['ravi-teja', 'rakshita', 'puri-jagannadh', 'prakash-raj', 'kota-srinivas-rao', 'ali'] },
  { title: 'Dhamaka', year: 2022, people: ['ravi-teja', 'sreeleela', 'rao-ramesh', 'tanikella-bharani', 'ali'] },
  { title: 'Krack', year: 2021, people: ['ravi-teja', 'shruti-haasan', 'ss-thaman', 'varalaxmi', 'samuthirakani'] },
  { title: 'Arjun Reddy', year: 2017, people: ['vijay-deverakonda', 'sandeep-vanga', 'rahul-ramakrishna', 'priyadarshi'] },
  { title: 'Geetha Govindam', year: 2018, people: ['vijay-deverakonda', 'rashmika', 'vennela-kishore', 'rahul-ramakrishna', 'nassar', 'nithya-menen'] },
  { title: 'Pelli Choopulu', year: 2016, people: ['vijay-deverakonda', 'tharun-bhascker', 'priyadarshi'] },
  { title: 'Mahanati', year: 2018, people: ['keerthy-suresh', 'samantha', 'vijay-deverakonda', 'nag-ashwin', 'mickey-j-meyer', 'prakash-raj', 'rajendra-prasad', 'tanikella-bharani', 'naga-chaitanya'] },
  { title: 'Kushi (2023)', year: 2023, people: ['vijay-deverakonda', 'samantha', 'hesham', 'vennela-kishore', 'rohini', 'murali-sharma', 'rahul-ramakrishna'] },
  { title: 'Bommarillu', year: 2006, people: ['siddharth', 'genelia', 'devi-sri-prasad', 'prakash-raj', 'brahmi', 'sunil', 'kota-srinivas-rao', 'tanikella-bharani', 'jayasudha'] },
  { title: 'Nuvvostanante Nenoddantana', year: 2005, people: ['siddharth', 'trisha', 'devi-sri-prasad', 'prakash-raj', 'sunil', 'tanikella-bharani', 'jaya-prakash-reddy'] },
  { title: 'Happy Days', year: 2007, people: ['sekhar-kammula', 'mickey-j-meyer', 'tamannaah', 'rahul'] },
  { title: 'Fidaa', year: 2017, people: ['sai-pallavi', 'sekhar-kammula', 'varun-tej', 'satyam-rajesh'] },
  { title: 'Love Story', year: 2021, people: ['naga-chaitanya', 'sai-pallavi', 'sekhar-kammula', 'rao-ramesh'] },
  { title: 'Ye Maaya Chesave', year: 2010, people: ['naga-chaitanya', 'samantha', 'nani', 'trisha'] },
  { title: 'Majili', year: 2019, people: ['naga-chaitanya', 'samantha', 'rao-ramesh', 'ss-thaman'] },
  { title: 'Premam', year: 2016, people: ['naga-chaitanya', 'shruti-haasan', 'venkatesh', 'nagarjuna', 'brahmaji'] },
  { title: 'Ready', year: 2008, people: ['ram-pothineni', 'genelia', 'srinu-vaitla', 'devi-sri-prasad', 'brahmi', 'kota-srinivas-rao', 'sunil', 'tanikella-bharani', 'nassar', 'jaya-prakash-reddy'] },
  { title: 'iSmart Shankar', year: 2019, people: ['ram-pothineni', 'puri-jagannadh', 'mani-sharma', 'satya'] },
  { title: 'A Aa', year: 2016, people: ['nithiin', 'samantha', 'trivikram', 'mickey-j-meyer', 'rao-ramesh', 'nassar', 'srinivas-avasaraala'] },
  { title: 'Bheeshma', year: 2020, people: ['nithiin', 'rashmika', 'vennela-kishore', 'raghu-babu', 'brahmaji'] },
  { title: 'Ishq', year: 2012, people: ['nithiin', 'nithya-menen', 'rohini', 'ajay'] },
  { title: 'Shatamanam Bhavati', year: 2017, people: ['sharwanand', 'mickey-j-meyer', 'prakash-raj', 'jayasudha', 'naresh'] },
  { title: 'Express Raja', year: 2016, people: ['sharwanand', 'saptagiri', 'brahmaji', 'prabhas-sreenu'] },
  { title: 'Jathi Ratnalu', year: 2021, people: ['naveen-polishetty', 'priyadarshi', 'rahul-ramakrishna', 'nag-ashwin', 'brahmi', 'murali-sharma', 'tanikella-bharani', 'vennela-kishore'] },
  { title: 'Agent Sai Srinivasa Athreya', year: 2019, people: ['naveen-polishetty', 'shruti-sharma', 'suhas'] },
  { title: 'Miss Shetty Mr Polishetty', year: 2023, people: ['naveen-polishetty', 'anushka-shetty', 'murali-sharma', 'nassar'] },
  { title: 'Goodachari', year: 2018, people: ['adivi-sesh', 'prakash-raj', 'vennela-kishore', 'jagapathi-babu'] },
  { title: 'Evaru', year: 2019, people: ['adivi-sesh', 'naveen-chandra', 'murali-sharma'] },
  { title: 'Major', year: 2022, people: ['adivi-sesh', 'prakash-raj', 'murali-sharma'] },
  { title: 'Ee Nagaraniki Emaindi', year: 2018, people: ['vishwak-sen', 'tharun-bhascker', 'abhinav-gomatham'] },
  { title: 'Falaknuma Das', year: 2019, people: ['vishwak-sen', 'tharun-bhascker'] },
  { title: 'Sita Ramam', year: 2022, people: ['mrunal-thakur', 'rashmika', 'tharun-bhascker', 'prakash-raj', 'murali-sharma', 'vennela-kishore', 'sunil'] },
  { title: 'Mathu Vadalara', year: 2019, people: ['satya', 'vennela-kishore', 'brahmaji', 'sri-simha'] },
  { title: 'DJ Tillu', year: 2022, people: ['murali-sharma', 'brahmaji', 'narra-srinu'] },
  { title: 'Arundhati', year: 2009, people: ['anushka-shetty', 'sonu-sood', 'sayaji-shinde'] },
  { title: 'Leader', year: 2010, people: ['rana-daggubati', 'sekhar-kammula', 'mickey-j-meyer', 'kota-srinivas-rao', 'tanikella-bharani', 'suhasini'] },
  { title: 'Nene Raju Nene Mantri', year: 2017, people: ['rana-daggubati', 'kajal-aggarwal', 'tanikella-bharani'] }
];

export const CHARACTER_MAP = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

/**
 * Normalize movie titles for fuzzy matching (strips punctuation, spaces, articles).
 */
export function normalizeMovieTitle(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[:\-–—.,'"!?()]/g, ' ')
    .replace(/\b(the|a|an)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns all known movies in our database that feature BOTH charA and charB.
 */
export function findSharedMovies(charA, charB) {
  if (!charA || !charB || charA === charB) return [];
  return MOVIES.filter((m) => m.people.includes(charA) && m.people.includes(charB));
}

/**
 * Checks if a guessed movie title matches any known shared movie between charA and charB.
 * Returns { matched: boolean, movie: object|null }
 */
export function verifySharedMovie(charA, charB, guessTitle) {
  const normGuess = normalizeMovieTitle(guessTitle);
  if (!normGuess) return { matched: false, movie: null };
  const shared = findSharedMovies(charA, charB);
  for (const m of shared) {
    const normTitle = normalizeMovieTitle(m.title);
    if (
      normTitle === normGuess ||
      (normGuess.length >= 4 && normTitle.includes(normGuess)) ||
      (normTitle.length >= 4 && normGuess.includes(normTitle))
    ) {
      return { matched: true, movie: m };
    }
  }
  return { matched: false, movie: null };
}
