/*
 * UST CSC Website - content file
 * ---------------------------------------------------------------
 * Edit THIS file to update the site. Layouts read from it, so you
 * never need to touch the HTML to add a post or an officer.
 *
 * Anything in [square brackets] is a placeholder to replace.
 */
window.CSC_DATA = {
  term: "A.Y. 2026-2027",
  tagline: "Higit na Palaban, Higit na Makabayan",
  hashtags: ["#HigitNaPalabanHigitNaMakabayan", "#USTCSC2627"],

  // Official social media accounts (footer "Follow us")
  social: [
    { name: "Facebook", handle: "USTCSC", url: "https://www.facebook.com/USTCSC" },
    { name: "Instagram", handle: "@ust.csc", url: "https://www.instagram.com/ust.csc/" },
    { name: "X", handle: "@ust_csc", url: "https://x.com/ust_csc" },
    { name: "Threads", handle: "@ust.csc", url: "https://www.threads.com/@ust.csc" }
  ],

  about: {
    // Short descriptions of the two boards, based on the CSC Constitution (editable in Admin → Term & GPOA)
    ebAbout: "Under Article VI of the CSC Constitution, the Executive Board carries out the policies, rules, regulations and decisions adopted by the Central Student Council.",
    cbAbout: "Under Article VII of the CSC Constitution, the Central Board is the legislative body of the Central Student Council. It is composed of all local student council presidents, each elected at large in their own faculty, college or school, with the CSC President as an ex-officio member. It formulates the policies, rules and regulations that directly affect the welfare and interest of the students, and is convened by its Speaker.",
    mission: "The Central Student Council, in cognizance of its vision, commits itself to act as the unifying and motivating force among the local student councils and of student activities related to them. Its focus is to promote the welfare of the students in line with the mission-vision of the University of Santo Tomas. Among others, it shall be the forefront in protecting and upholding the democratic rights and welfare of the students and be the umbrella organization of all local student councils which shall be autonomous vis-à-vis the CSC.",
    vision: "The Central Student Council envisions itself as the premier student government of the University of Santo Tomas which influences, unites, and motivates the local student councils towards the realization of their visions and goals and work towards the common good of our students in the spirit of service and love.",
    ustMotto: { latin: "Veritas in Caritate", source: "Eph. 4:15", meaning: "Truth in Charity" },
    gpoa: {
      logo: "assets/gpoa-logo.png",
      motto: "Higit na Palaban, Higit na Makabayan",
      pillars: ["Competence", "Compassion", "Commitment"],
      paragraphs: [
        "“Higit na Palaban, Higit na Makabayan” encapsulates the Council’s commitment to a more assertive brand of leadership, and a profound dedication to the welfare of Thomasian students and the Filipino people. Driven by the 3Cs: Competence, Compassion, and Commitment, it signifies the transformation of academic excellence to active nation-building, bridging the gap between university life among Thomasian students and the broader realities of the Filipino people; empowering every Thomasian to carry the light of truth (Veritas) beyond the university.",
        "Furthermore, the Council is committed to sharpening its resolve, bolstering the courage of the student body and ensuring that every initiative is rooted in the genuine aspirations of the Thomasian studentry and the broader Filipino masses. By transcending traditional student politics and embracing this more courageous stance, the Council strives to set a higher standard of service that is both inclusive in its reach and visionary in its pursuit of a more just society."
      ]
    }
  },

  // Contact directory. "main" is shown in the footer.
  contact: {
    main: "csc@ust.edu.ph",
    lead: "Questions or concerns? Email the office that handles it, or visit us at the CSC office.",
    location: "Rm. 201, Tan Yan Kee Student Center, UST, España Boulevard, Sampaloc, Manila",
    offices: [
      { office: "General inquiries", lines: [
        { label: "Main", email: "csc@ust.edu.ph" } ] },
      { office: "Office of the President", lines: [
        { label: "Main", email: "ustcsc.opres@gmail.com" },
        { label: "Grievance and Student Welfare", email: "ustcsc.gswc@gmail.com" } ] },
      { office: "Office of the Vice President", lines: [
        { label: "Main", email: "ustcsc.officeofthevicepresident@gmail.com" },
        { label: "Partnerships", email: "ustcsc.partnerships@gmail.com" } ] },
      { office: "Office of the Secretary", lines: [
        { label: "Main", email: "ustcsc.officeofthesecretary@gmail.com" } ] },
      { office: "Office of the Treasurer", lines: [
        { label: "Main", email: "ustcsc.officeofthetreasurer@gmail.com" },
        { label: "Sponsorships", email: "ustcsc.sponsorships@gmail.com" } ] },
      { office: "Office of the Auditor", lines: [
        { label: "Main", email: "ustcsc.officeoftheauditor@gmail.com" } ] },
      { office: "Office of the Public Relations Officer", lines: [
        { label: "Main", email: "ustcsc.publicrelationsoffice@gmail.com" } ] },
      { office: "Office of the Chief-of-Staff", lines: [
        { label: "Main", email: "ustcsc.officeofthechiefofstaff@gmail.com" },
        { label: "Human Resources", email: "ustcsc.humanresources@gmail.com" } ] },
      { office: "Central Board", lines: [
        { label: "Main", email: "centralboard.ust@gmail.com" } ] }
    ]
  },

  // Adviser
  adviser: [
    { role: "Adviser", name: "Asst. Prof. Jaezamie V. Ong, MA, CSASS", photo: "assets/officers/ong.jpg", note: "Director, Office for Student Affairs (OSA)" }
  ],

  // Local student councils (from The CSC Orbit): shown on the CSC Directory page
  lscDirectory: [
      { name: "AMV - College of Accountancy", email: "sc.acct@ust.edu.ph" },
      { name: "College of Architecture", email: "sc.archi@ust.edu.ph" },
      { name: "College of Commerce and Business Administration", email: "sc.comm@ust.edu.ph" },
      { name: "College of Education", email: "sc.educ@ust.edu.ph" },
      { name: "College of Fine Arts and Design", email: "sc.cfad@ust.edu.ph" },
      { name: "College of Information and Computing Sciences", email: "sc.cics@ust.edu.ph" },
      { name: "College of Nursing", email: "sc.nur@ust.edu.ph" },
      { name: "College of Rehabilitation Sciences", email: "sc.crs@ust.edu.ph" },
      { name: "College of Science", email: "sc.sci@ust.edu.ph" },
      { name: "College of Tourism and Hospitality Management", email: "sc.cthm@ust.edu.ph" },
      { name: "Conservatory of Music", email: "sc.music@ust.edu.ph" },
      { name: "Ecclesiastical Faculties - Sacred Theology", email: "sc.ts.eccle@ust.edu.ph" },
      { name: "Ecclesiastical Faculties - Philosophy", email: "sc.fpsf.eccle@ust.edu.ph" },
      { name: "Ecclesiastical Faculties - Canon Law", email: "sc.cls.eccle@ust.edu.ph" },
      { name: "Faculty of Arts and Letters", email: "sc.ab@ust.edu.ph" },
      { name: "Faculty of Civil Law", email: "sc.law@ust.edu.ph" },
      { name: "Faculty of Engineering", email: "sc.eng@ust.edu.ph" },
      { name: "Faculty of Medicine and Surgery", email: "sc.med@ust.edu.ph" },
      { name: "Faculty of Pharmacy", email: "sc.pharma@ust.edu.ph" },
      { name: "Institute of Physical Education and Athletics", email: "sc.ipea@ust.edu.ph" },
      { name: "Junior High School", email: "sc.jhs@ust.edu.ph" },
      { name: "Education High School", email: "sc.ehs@ust.edu.ph" },
      { name: "Senior High School", email: "studentcouncil.shs@ust.edu.ph" }
  ],

  // Student services: grievance desk and lost and found (public)
  // "Chat with us": opens a Messenger chat with the CSC Facebook Page (edited in Admin → Chat with us)
  // fixed page text changed in Admin (Page text): original English → new English / Filipino
  texts: { en: {}, fil: {} },
  chat: {
    enabled: true,
    floating: true,
    url: "https://m.me/USTCSC",
    label: "Chat with us",
    hours: "Messages are answered on school days, 8 AM to 5 PM."
  },
  // the boxes on the Student Services page (edited in Admin → Services → Service boxes)
  serviceBoxes: [
    {
      "title": "Report to the CSC",
      "text": "Report a CSC officer or staff member, or a campus facility or safety issue.",
      "link": "#report",
      "featured": true
    },
    {
      "title": "Grievance Desk",
      "text": "Raise a concern about academics, facilities, services or your rights as a Thomasian.",
      "link": "#grievance"
    },
    {
      "title": "Report a Red-Tagging Incident",
      "text": "Report it safely and confidentially.",
      "link": "#redtag"
    },
    {
      "title": "Lost and Found",
      "text": "Report a lost or found item, and see items waiting to be claimed.",
      "link": "#lost-found"
    },
    {
      "title": "CSC Directory",
      "text": "Email addresses of every CSC office and the Central Board.",
      "link": "#directory"
    },
    {
      "title": "Local Student Councils",
      "text": "Your college's, faculty's or school's student council: its email and Facebook page.",
      "link": "#councils"
    },
    {
      "title": "Downloads",
      "text": "Official documents, forms and guides from the council, free for every Thomasian.",
      "link": "#downloads"
    },
    {
      "title": "FAQs",
      "text": "Quick answers about the council, its services and how to reach us.",
      "link": "#faqs"
    }
  ],
  studentServices: {
    grievanceEmail: "ustcsc.gswc@gmail.com",
    // The Grievance and Student Welfare Committee's Google Form (the "File a grievance" button)
    redtagForm: "",
    grievanceForm: "https://docs.google.com/forms/d/e/1FAIpQLSchMmvRaf7_XJZaaiMoB6-tNJjfl6P14P4T81VTLCrImOBUeQ/viewform",
    lostFoundEmail: "csc@ust.edu.ph",
    // The Lost and Found desk's Google Form (both report cards open it)
    lostFoundForm: "https://forms.gle/Sp1RqerQDsVrLrm39",
    lostFoundIntro: "Report a lost or found item, or check the list below. Found items can be claimed at the CSC office with a valid UST ID.",
    // Items surrendered to the CSC office. Newest first. Remove an item once it's claimed.
    // { item: "Black umbrella", where: "Plaza Mayor", date: "2026-11-20" }
    foundItems: []
  },

  // FAQs page (public). Answers can include a link: put the page in "link" and its label in "linkText".
  faqs: [
    { group: "About the council", items: [
      { q: "What is the UST Central Student Council?", a: "The CSC is the student government of the University of Santo Tomas. It acts as the unifying and motivating force among the local student councils, promotes the welfare of students, and upholds their democratic rights.", link: "#council", linkText: "Get to Know Your Council" },
      { q: "Who are the officers this term?", a: "The Executive Board, Central Board and Adviser for A.Y. 2026-2027 are listed on The council page. Tap an officer to see their office's coordinators and directors.", link: "#council", linkText: "Meet your officers" },
      { q: "Where is the CSC office?", a: "Rm. 201, Tan Yan Kee Student Center, UST, España Boulevard, Sampaloc, Manila." }
    ] },
    { group: "Services", items: [
      { q: "How do I raise a concern or grievance?", a: "File it through the Grievance Desk. The Grievance and Student Welfare Committee reviews every concern, may contact you for details, and raises it with the right office.", link: "#grievance", linkText: "Go to the Grievance Desk" },
      { q: "How do I message the CSC?", a: "Tap Chat with us at the bottom right of any page. Choose Message on this site to sign in with your UST email and write to the CSC; the reply shows on the site. Or choose Chat on Messenger to chat with the CSC Facebook Page.", link: "#message", linkText: "Message the CSC" },
      { q: "How do I report a CSC officer or a campus issue?", a: "Use Report to the CSC in Student Services. Fill in the form with your UST email and what happened. It prepares an email to the council that you send from your own account, and the council follows up with you there.", link: "#report", linkText: "Go to Report to the CSC" },
      { q: "I lost something on campus. What do I do?", a: "Report it on the Lost and Found page and check the list of items waiting to be claimed. Found items are claimed at the CSC office with a valid UST ID.", link: "#lost-found", linkText: "Go to Lost and Found" },
      { q: "I found an item. Where do I bring it?", a: "Report it on the Lost and Found page, then bring it to the CSC office so its owner can claim it.", link: "#lost-found", linkText: "Report a found item" },
      { q: "What is Tiger Trace?", a: "Tiger Trace is the council's monthly transparency series. One issue comes out each month so every Thomasian can follow the council's work across the term.", link: "#tiger-trace", linkText: "Open Tiger Trace" },
      { q: "Where can I download official CSC documents?", a: "Official documents, forms and guides are on the Downloads page.", link: "#downloads", linkText: "Go to Downloads" }
    ] },
    { group: "Contact and partnerships", items: [
      { q: "How do I contact a specific office?", a: "Every office's email is in the CSC Directory. Not sure which office handles your concern? Write to csc@ust.edu.ph.", link: "#directory", linkText: "Open the office directory" },
      { q: "How can my organization or brand partner with or sponsor the CSC?", a: "For partnerships, email ustcsc.partnerships@gmail.com. For sponsorships, email ustcsc.sponsorships@gmail.com. Contact persons are on the Partners and Sponsors page.", link: "#partners", linkText: "Partners and Sponsors" },
      { q: "Where can I follow the CSC?", a: "Facebook: /USTCSC. Instagram and Threads: @ust.csc. X: @ust_csc." }
    ] },
    { group: "For CSC members", items: [
      { q: "What is the Members Hub?", a: "A members-only space for CSC officers and staff, with the council's internal processes, the UJRF and HR reporting. Sign in with your UST Google account to open it.", link: "#members", linkText: "Open the Members Hub" }
    ] }
  ],

  // Downloads page (public). url: a Google Drive share link set to "Anyone with the link"
  // (or a file in assets/). Leave url "" to show "Coming soon".
  downloads: [
    {
      "group": "Governance",
      "items": [
        {
          "title": "CSC Constitution",
          "type": "PDF",
          "url": "https://drive.google.com/file/d/1EszWUtBLJrfc7ifuU-rIcOcm2qGTwzrY/view",
          "text": "The 2003 Student Government Constitution of the University of Santo Tomas. Opens with a UST Google account."
        },
        {
          "title": "UST CSC Central Board Internal Rules",
          "type": "PDF",
          "url": "https://drive.google.com/file/d/1Jjr6XWb2n1LooTp5enhm3m5qutoLzb3Z/view",
          "text": "The Central Board's rules of procedure, adopted in 2022. Opens with a UST Google account."
        },
        {
          "title": "Magna Carta for Students",
          "type": "PDF",
          "url": "",
          "text": "The rights and welfare of every Thomasian student."
        }
      ]
    },
    {
      "group": "Forms and guides",
      "items": [
        {
          "title": "UST Student Handbook (Revised 2026)",
          "type": "PDF",
          "url": "https://www.ust.edu.ph/wp-content/uploads/2026/08/UST-Student-Handbook-Revised-2026.pdf",
          "text": "The University's policies, rules and regulations for students."
        },
        {
          "title": "UST STRAW Guidebook",
          "type": "PDF",
          "url": "https://drive.google.com/file/d/1JgHiFemLzZ6KPRvwX5gnQ-FZohsxctaQ/view",
          "text": "The guidebook for student grievances. Opens with a UST Google account."
        },
        {
          "title": "USEC",
          "type": "Page",
          "url": "https://sites.google.com/ust.edu.ph/ust-csc/downloadables#h.zb1qqf2dp2k8",
          "text": "From the UST CSC downloadables page."
        }
      ]
    },
    {
      "group": "Reports",
      "items": [
        {
          "title": "Tiger Trace Issues",
          "type": "Page",
          "url": "#tiger-trace",
          "text": "The council's monthly transparency series."
        }
      ]
    }
  ],

  // Partnerships and sponsorships - shown on the Contact page
  calls: [
    {
      id: "partners",
      title: "Be one of our partners",
      tag: "Partnerships · Office of the Vice President",
      pitch: "Ignite the future of Thomasian leadership! The UST Central Student Council is calling on partners to co-create game-changing experiences. Let’s join forces to break boundaries, empower students, and spark lasting change across the campus!",
      email: "ustcsc.partnerships@gmail.com",
      image: "assets/partners.jpg",
      imageAlt: "Be one of our partners! UST CSC partnerships pubmat with contact persons",
      contacts: [
        { name: "Franz Rickhayle Salangsang", role: "Vice President, Central Student Council", email: "franzrickhayle.salangsang.ab@ust.edu.ph" },
        { name: "Karylle Mikhaela Chan", role: "Coordinator to the Vice President", email: "karyllemikhaela.chan.sci@ust.edu.ph" },
        { name: "Gazi Hezekiel Esguerra", role: "Director for Partnerships", email: "gadihezekiel.esguerra@ust.edu.ph" }
      ]
    },
    {
      id: "sponsors",
      title: "Be one of our sponsors",
      tag: "Sponsorships · Office of the Treasurer",
      pitch: "",
      email: "ustcsc.sponsorships@gmail.com",
      image: "assets/sponsors.jpg",
      imageAlt: "Be one of our sponsors! UST CSC sponsorships pubmat with contact persons",
      contacts: [
        { name: "Zedrich Charles G. Daz", role: "Treasurer, UST Central Student Council", email: "zedrichcharles.daz@ust.edu.ph", phone: "0926 026 7269" },
        { name: "Ravienne R. Dela Cruz", role: "Coordinator to the Treasurer", email: "ravienne.delacruz@ust.edu.ph", phone: "0926 727 9598" },
        { name: "Hannah Francesca T. Nipas", role: "Director for Sponsorships", email: "hannahfrancesca.nipas.educ@ust.edu.ph", phone: "0917 129 0914" }
      ]
    }
  ],

  // Executive Board. Photos live in assets/officers/.
  // Each officer's "directory" lists that office's coordinators and committees
  // (directors only). Names and positions only, from the CSC Directory '26-'27.
  officers: [
    {
      "role": "President",
      "name": "Annie Nicholle Agon",
      "photo": "assets/officers/agon.jpg",
      "office": "Office of the President",
      "directory": {
        "coordinators": [
          "Christian Gradymil Benedito",
          "Ma. Sophia Galagar"
        ],
        "committees": [
          {
            "name": "Legal Affairs Committee",
            "members": [
              {
                "name": "Naomi Louise Rance",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Grievance and Student Welfare Committee",
            "members": [
              {
                "name": "Alliah Sabando",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Policy Development Committee",
            "members": [
              {
                "name": "Hans Rheymer Montiero",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Education and Research Committee",
            "members": [
              {
                "name": "Dave Kreon Sopandi",
                "role": "Director"
              }
            ]
          }
        ]
      }
    },
    {
      "role": "Vice President",
      "name": "Franz Rickhayle Salangsang",
      "photo": "assets/officers/salangsang.jpg",
      "office": "Office of the Vice President",
      "directory": {
        "coordinators": [
          "Karylle Mikhaela Chan",
          "Chloe Margarette Ocampo"
        ],
        "committees": [
          {
            "name": "Partnerships Committee",
            "members": [
              {
                "name": "Gadi Hezekiel Esguerra",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Advocacies Committee",
            "members": [
              {
                "name": "Carl Nicholas Salamat",
                "role": "Director"
              }
            ]
          }
        ]
      }
    },
    {
      "role": "Secretary",
      "name": "Clarence Isaac Mindo",
      "photo": "assets/officers/mindo.jpg",
      "office": "Office of the Secretary",
      "directory": {
        "coordinators": [
          "Gianne Elyzza Manuyag",
          "Ellynor Lacatan"
        ],
        "committees": [
          {
            "name": "Secretariat Committee",
            "members": [
              {
                "name": "Chynna Macabalo",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Community Development Committee",
            "members": [
              {
                "name": "Kimi Therese Perez",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Gender, Health, and Wellness Committee",
            "members": [
              {
                "name": "Mark Reginald Lim",
                "role": "Director"
              }
            ]
          }
        ]
      }
    },
    {
      "role": "Treasurer",
      "name": "Zedrich Charles Daz",
      "photo": "assets/officers/daz.jpg",
      "office": "Office of the Treasurer",
      "directory": {
        "coordinators": [
          "Ravienne Dela Cruz",
          "Hailey Jei Aguilar"
        ],
        "committees": [
          {
            "name": "Finance Committee",
            "members": [
              {
                "name": "Calvin Mikhail Del Rosario",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Sponsorship Committee",
            "members": [
              {
                "name": "Hannah Francesca Nipas",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Logistics Committee",
            "members": [
              {
                "name": "Aaron Gabriel Fernando",
                "role": "Director"
              }
            ]
          }
        ]
      }
    },
    {
      "role": "Auditor",
      "oic": true,
      "oicOther": true,
      "otherRole": "Vice President",
      "name": "Franz Rickhayle Salangsang",
      "photo": "assets/officers/salangsang.jpg",
      "office": "Office of the Auditor",
      "directory": {
        "coordinators": [
          "Sheilla May Nazario",
          "Hyacinth Birung"
        ],
        "committees": [
          {
            "name": "Audit Committee",
            "members": [
              {
                "name": "Raphael Manalang",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Crisis Management Committee",
            "members": [
              {
                "name": "Angela Fiona Palaya",
                "role": "Director"
              }
            ]
          }
        ]
      }
    },
    {
      "role": "Public Relations Officer",
      "name": "Mecaella Sean Carl Capalar",
      "photo": "assets/officers/capalar.jpg",
      "office": "Office of the Public Relations Officer",
      "directory": {
        "coordinators": [
          "Earl Glenniel Belen",
          "King Daeniele Manlapaz"
        ],
        "committees": [
          {
            "name": "Marketing and Promotions Committee",
            "members": [
              {
                "name": "Aaron Chastine Villajin",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Communications and Internal Affairs Committee",
            "members": [
              {
                "name": "Vince Matthew Henson",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Creatives and Design Committee",
            "members": [
              {
                "name": "Louie Jeanne Angco",
                "role": "Director"
              },
              {
                "name": "Veronica Emilianne Viñas",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Media Coverage Committee",
            "members": [
              {
                "name": "Allaine Gail Bañez",
                "role": "Director"
              }
            ]
          }
        ]
      }
    },
    {
      "role": "Chief of Staff",
      "name": "Carl Michael Galang",
      "photo": "assets/officers/galang.jpg",
      "office": "Office of the Chief-of-Staff",
      "directory": {
        "coordinators": [
          "Jasper Paul Cruz",
          "Christiann Kevin Enriquez",
          "Lance Edward Philippe Hernandez"
        ],
        "committees": [
          {
            "name": "Human Resources Committee",
            "members": [
              {
                "name": "Cyrus John Bayonito",
                "role": "Director"
              },
              {
                "name": "Kyrie Eleison Ponce",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Productions and Operations Committee",
            "members": [
              {
                "name": "Amber Julianne Palomares",
                "role": "Director"
              }
            ]
          },
          {
            "name": "House of Talents Committee",
            "members": [
              {
                "name": "Ma. Clarabelle Esquinas",
                "role": "Director"
              }
            ]
          },
          {
            "name": "Experience CSC",
            "members": []
          }
        ]
      }
    }
  ],

  // Central Board
  centralBoard: [
    { role: "Speaker", name: "Ezekiel Josh Lagat", photo: "assets/officers/lagat.jpg", note: "President, Medicine Student Council" },
    { role: "Deputy Speaker", name: "Mark Dennis Del Rosario", photo: "assets/officers/del-rosario.jpg", note: "President, Nursing Central Board of Students" },
    { role: "Secretary-General", name: "Jennille Elisha Butacan", photo: "assets/officers/butacan.jpg", note: "President, Arts and Letters Student Council" },
    { role: "Deputy Secretary-General", name: "Kenneth Andrei Benito", photo: "assets/officers/benito.jpg", note: "President, College of Tourism and Hospitality Management Student Council" },
    { role: "Public Information Officer", name: "Natalie Mikaelle Santos", photo: "assets/officers/santos.jpg", note: "President, College of Education Student Council" }
  ],

  // Home page: the moving gold band, the cover picture under it, and the words on that picture.
  // Change these in Admin → Home.
  // Admin → Customize the site → Look of the site
  look: { style: "", fontHead: "", fontBody: "", textSize: "", motion: "", tigerWalk: true, tigerSpeed: "" },
  home: {
    marquee: ["Higit na Palaban", "Higit na Makabayan", "Veritas in Caritate"],
    coverImage: "assets/cover.jpg",
    coverImageAlt: "Higit na Palaban, Higit na Makabayan: UST Central Student Council A.Y. 2026-2027 cover art",
    coverWords: "Veritas in Caritate",
    coverWordsLatin: true
  },

  // Group photo of the Executive Board, shown behind the heading of The council page.
  // Change it in Admin → Term & GPOA. Leave empty for a plain heading.
  councilPhoto: "assets/council-group.jpg",
  councilPhotoAlt: "The UST Central Student Council Executive Board, A.Y. 2026-2027",

  // Past councils - filled in by Admin → "Start a new term". Newest first.
  // Each: { term, adviser: [{role, name}], officers: [{role, name}], centralBoard: [{role, name}] }
  pastCouncils: [],

  // Projects & News - newest first. type: "Project" | "Announcement" | "Event"
  // Optional: image (cover photo), gallery (list of photos), body (full text; blank line = new paragraph).
  posts: [
    {
      "type": "Event",
      "title": "Beyond the Arch",
      "date": "2026-11-27",
      "summary": "Where learning goes beyond the classroom through workshops and activities that bring your interests into play. Thomasians explored a new hobby, pick up a skill, and connect with fellow Thomasians!",
      "body": "Beyond the Arch is a student welfare project of the UST Central Student Council, created for the whole Thomasian community. It grows from the belief that the Thomasian experience goes beyond academics: every student is more than their grades, deadlines, and responsibilities.\n\nThe project gives students from every college, faculty, and institute a space to pause, recharge, and rediscover the joy of doing something just for themselves. Through creative and restorative activities, Beyond the Arch encourages Thomasians to express themselves, connect with one another, and put their well-being first in the middle of a demanding university life.\n\nWith Beyond the Arch, the CSC affirms its commitment to serving the student body both inside the classroom and beyond it. It cares for each student's mind, heart, and overall well-being, because a Thomasian who is cared for is a Thomasian who can truly thrive.",
      "image": "",
      "imageAlt": "",
      "gallery": []
    }
  ],

  // Home page "The latest" cards (links go to Facebook)
  latest: [
    { tag: "Student Welfare", title: "Student concerns, heard.", text: "Discover how to connect with the council and bring student concerns forward.", url: "#grievance", linkText: "Go to the Grievance Desk" },
    { tag: "Community", title: "Your guide to getting involved.", text: "Explore opportunities to participate, collaborate, and serve the Thomasian community.", url: "#updates", linkText: "See projects and events" },
    { tag: "Governance", title: "Keeping council work transparent.", text: "A space for council reports, statements, and accountability updates.", url: "#tiger-trace", linkText: "Read Tiger Trace" }
  ],

  // Latest - writing by the council: statements, articles, essays, open letters,
  // literary pieces. Newest first. body: full text, blank line = new paragraph.
  // id: short web address for the piece (letters, numbers and dashes).
  // announcements on the Updates page (edited in Admin → Announcements)
  announcements: [],
  // Promoted events: the moving poster strip on the Events page (Admin → Promoted events)
  promos: [],
  // registered student organizations' public names and logos (shown on their events); Admin → Councils & organizations → Student organizations
  orgDir: [],
  // each local student council's logo, for its button in Events around campus (Admin can replace one)
  lscLogos: {
      "AMV - College of Accountancy": "assets/lsc/accountancy.png",
      "College of Architecture": "assets/lsc/architecture.png",
      "College of Commerce and Business Administration": "assets/lsc/commerce.png",
      "College of Education": "assets/lsc/education.png",
      "College of Fine Arts and Design": "assets/lsc/cfad.png",
      "College of Information and Computing Sciences": "assets/lsc/cics.png",
      "College of Nursing": "assets/lsc/nursing.png",
      "College of Rehabilitation Sciences": "assets/lsc/crs.png",
      "College of Science": "assets/lsc/science.png",
      "College of Tourism and Hospitality Management": "assets/lsc/cthm.png",
      "Conservatory of Music": "assets/lsc/music.png",
      "Ecclesiastical Faculties - Sacred Theology": "assets/lsc/theology.png",
      "Ecclesiastical Faculties - Philosophy": "assets/lsc/philosophy.png",
      "Faculty of Arts and Letters": "assets/lsc/ab.png",
      "Faculty of Civil Law": "assets/lsc/civillaw.png",
      "Faculty of Engineering": "assets/lsc/engineering.png",
      "Faculty of Medicine and Surgery": "assets/lsc/medicine.png",
      "Faculty of Pharmacy": "assets/lsc/pharmacy.png",
      "Institute of Physical Education and Athletics": "assets/lsc/ipea.png",
      "Junior High School": "assets/lsc/jhs.png",
      "Education High School": "assets/lsc/ehs.png",
      "Senior High School": "assets/lsc/shs.png"
  },
  // the "Want your event featured?" box: the request form for student organizations
  promoAsk: { orgForm: "" },
  // the advisory repository on the Updates page (edited in Admin → Advisories)
  advisories: [],
  writings: [
    {
      "id": "statement-against-pax-silica",
      "kind": "Statement",
      "title": "Statement Against Pax Silica",
      "date": "2026-11-25",
      "author": "UST Central Student Council Executive Board",
      "summary": "",
      "body": "",
      "image": "",
      "imageAlt": ""
    }
  ],

  // Tiger Trace - monthly series, one issue per month. Newest first.
  // month: "YYYY-MM". file: link to the issue (PDF in assets/ or a Google Drive link).
  tigerTrace: [],
  reforms: [],
  // GPOA progress on The council page (Admin → Council → GPOA progress)
  gpoaPlan: [],
  // pages and sections hidden from visitors (Admin → Page text → Show or hide)
  hide: { pages: [], sections: [] },

  // Members Hub - internal processes. Point each url at a file or folder in
  // Google Drive shared ONLY with CSC members (UST accounts). The site lists
  // the links; Google's sharing settings are what keep the content private.
  // Live saves on the GitHub Pages site (Firebase). Not a password: Firebase web
  // configs are public by design. Who may save is set by firestore.rules.
  firebase: {
    apiKey: "AIzaSyAwmuarb4Q2XddOV9l7a4jzpcOtDLlAbeA",
    authDomain: "csc-website-d5907.firebaseapp.com",
    projectId: "csc-website-d5907",
    storageBucket: "csc-website-d5907.firebasestorage.app",
    messagingSenderId: "734383736192",
    appId: "1:734383736192:web:c2416e1d4125a3b1a1ed65",
    // true only after switching to the Blaze plan and turning on Storage;
    // until then photos are kept in the database (free)
    useStorage: false
  },
  members: {
    // Sign-in for the Members Hub.
    //  googleClientId: create one at console.cloud.google.com → APIs & Services →
    //    Credentials → "OAuth client ID" (Web application). Add the site's address
    //    (e.g. https://ustcsc.github.io) under "Authorised JavaScript origins".
    //  allowlistSha256: leave empty to let any @ust.edu.ph account in, or list the
    //    SHA-256 of each member's lowercase email so only CSC members get in
    //    (see README → "Members Hub sign-in" for how to make these).
    auth: {
      googleClientId: "1001705621607-06v5dl8e3n02tmah2ham3fl826ueveif.apps.googleusercontent.com",
      allowedDomain: "ust.edu.ph",
      // 252 CSC members (A.Y. 2026-2027). Regenerate with tools/hash-emails.py.
      // OPRO members (all committees): they can see hub boxes marked access: "opro".
      oproSha256: [
        "7556b0d8c2a2509c0c149f082e66f067bb5533e3274159cfe5da95cb13300147",
        "2553ba030362ca90b682d07908993abfd209cdaf516703f8b9501426097b65b4",
        "c4fe9152160f8c096d39ea51e071b1aaa9f06add7c4b12ba72bd5ac823daf3a7",
        "32e323a72b1ab0acb1cdfd5e64ccd7165b6eb0c55e66a0e57713a58ab7706462",
        "545b2d5cb424d1f01dbeff81ffc409a096a34a9df5007086689776373022f06f",
        "986b5d8b2eb28987715f44b12e875540457e8b04d85fcb1df296b9deb3ba5ce3",
        "0a4095f791e9717fcb5020af97e88b4eb0710281e1623bebd4dc8f3b7714e461",
        "96e65dba8e647aa17cc321f07ae40f2e790b9480a47e37507cfb5d4487ce6c90",
        "1b321004fbe2150b36534ba3d2db42b4f7db85bca0e15514128d18ea82ab575b",
        "4897644503048a2ae59136bd56e12f866aef4858d3bfa001592b4e27923cafef",
        "d493d3782c6961ce86471087691cadbc2e80e26945f45f94ca9c909c3aa04573",
        "ed0150a117024f6bb87c9f86070abc65477c19fbec5bac1269de109cb1dc9b9e",
        "ec7d8493e21d714694efcf5b3b5ef78e359894028d3fbe3c1ea26ba8d9335460",
        "b30aabfc1e98c47eafc8a276a976c31d35bde974a73c25b6af9b1199d37d0e9d",
        "0873b810c3e9bd0c15187e5aed45a44a3f0b2d1fa50531f7bbb57c8879aec053",
        "fbe96bddea0277c83c10841ca5566bc9586512c7ed8a0f41d140a766d0e6061c",
        "4679b65a94bdeecd0c8e3cae6fe146911a442c918109d9eb7862d459c97a4b42",
        "5ab3aa82e780393af275cfef2aa8528cecde70d4660de2171f03928358d844fe",
        "8f8b90d344c30d697643f786c3771982d7143efcfa9ad7571e4073eb01460035",
        "8106cc970de01600ef8fd7b3d1d6e5fe6f6d1816edbe5f77da24b6b8ac8816eb",
        "d07787aa1b85893e2e6651219e5aeb2a20adf579e4e3e89c81d4efca6ffb22d7",
        "f14fa9a56b1fab9da20999c5c2c9067e6de77ce46968899c42f1014104c9f4c5",
        "0757cb1802ab472a3b2c2af10c3166778e669bb472951a3d43b88a47bd2cca2b",
        "2826793b43a03a58fdf560e829fe4d83a2d53f7219e2ba201d7c4fa926143f16",
        "df7a43af1e4cb9b81578f37c674b1dafe451aabc53c067faa227d0d205e85fa1",
        "8191ed8a308e5368c042a256689e76cc0c5ecfce9efa2d32da01d2bb55ca9042",
        "8984bb8b247820689af00948b6e4482c9b9462c0e872115108c655c25eb6c63d",
        "91be8e3550c81f83059dc1f9f36a8746f01dbb6b77fad82731104ad504fbb37e",
        "475b116dd8f8b9e33f8c9aa2c3eb6e61aaed1458651e4bb6a80e652d09aa53ac",
        "592eb2f6d9b3130727095a253a73359f608b5df6f9baf3ea5fc8fbdafe723670",
        "4d5f9981d4495f3acab3d68b8f0a06e7d11fcbf7a01577f0dd230e0dc9dd82b4",
        "b9440fad199ba1e47229f4b7c915c23ddf36027b2d183ad0831bc8d13169c887",
        "5ff6947b7de36a88e6cf9810c732d108b2e97aa55adec60d97f88f430eda7671",
        "ea9f4ff85cac7f9a86c2962495e0e359fd84597ba674e17d95bad54a7907b602",
        "59c7ca5987d3a4c3d3d8e2a5741d6390fba81f59ef60f8b434a8f6eddbd1a22f",
        "1ccfc3658e39d18b6556485385a7b3c48446fbac7eb8dee730bd69c72906c208",
        "f9920bb551eb677e1e7fc3480fde87d186117d9c3bd278f573000668b6e1f8db",
        "cbc64b1dc95689d46c1ebca99af6efcdbde1882da29d6f4453dd30ba43bae71d",
        "28a6cdb95038edb084c4c3e010e9906e9972b33937187cfdf7ebc85c848b012e",
        "6887ed0a2afc7542e01f9b0518dfa72e74db8127992424316c896fe0c2dc3592",
        "d473fff216561a365efbb79b37458ef4e212b6aab8e407fd089d1d107306291b",
        "78e57082829322aa7b603381b96fe3b7f5953130f8e34bb5bade81f878b6f4a5",
        "bc7860bcc252863069978134482c9dfd09dd824f6ab2074dd74fcc2a89abb09a",
        "d5b5e77a044716cab7a49a87e38249146aa62570e21ebfa60ae59bad4aa3f051",
        "7503baecd7a30854ef5142213a496c6bcfebb769d17d7c32d4e52c2f5ef305fe"
      ],
      allowlistSha256: [
        "0082d06c4b5e80c9c00724f7058bd00cd2238d425c87448b146cb68071fa89fb",
        "04e6246199f050789c0b1b4d547f6f1d538a701e2960556680c0a29b2f3eae37",
        "0618bfc1737d8ce8829bff159daeb2ffaa2d227140d94aa8c7cd187ce200a67f",
        "069357c4a2c8367c04571348af29ec0daf1258fbd1728a3ca299f0e5868ac7cf",
        "06f05c3d37a1f42b47aa4e97207efd7a335f1517bde4306a2954c6a95f57236a",
        "0757cb1802ab472a3b2c2af10c3166778e669bb472951a3d43b88a47bd2cca2b",
        "0873b810c3e9bd0c15187e5aed45a44a3f0b2d1fa50531f7bbb57c8879aec053",
        "09a62a6da8b5ab136ef1f013571443b4bb295533acd224809457f268a721aecd",
        "0a4095f791e9717fcb5020af97e88b4eb0710281e1623bebd4dc8f3b7714e461",
        "0a56b93b9b2940cbb8d3d2d20bb64d1754885ef1f053b43db69125927d8868fc",
        "0c2817fe9bbaafa54ebaddf783505e75a9131835188a3fb3a4e69cdabde118e9",
        "0da38ed3aefcf8617d6ab7cb7125a6399ea59bbb59d9fd5ed58f1cb96e40d7dd",
        "0e5d5c55c6289925459108db12b1ba4d5680d2b8401918076df47d84c85c666e",
        "0ef2d31b9012c8a513107a6b90ea4fe3c3a2e840f3dcad94ab8b3c07f4c0d6d3",
        "1070615560b8c8521dd6a10665da1f174d5500ec17da14a56c7abb3dfffe2d43",
        "11793700fd40dd51fe809a1da826f3908c90f47e05dc63930cb664fc35be9c2d",
        "11c6c64a271ffa9577f1036d6668bf5e00018489ecbd8ac56a18e6f7511cf747",
        "11f483e7bd0359a80779f11171f82fbdb81ca051114e3905501f742d553f0b54",
        "13ff0934b095a7a2b1b30e5eb002c5818d45f1e24211a115e34429cf0a819ffe",
        "14ec09356fde1acef676b596e2a7657cff21300eb987e1fe51be523a89d78f0a",
        "1798c8d90972935faae5966c819bd2f135f380358979d55ec9c1e7406a2477d5",
        "19989c677d2da938dc219d1ba5145340229565ee0762632ff63c4522098f97b9",
        "19b7ef0fa9d8b66b77e16eca2ac4198807f3fa687cdcbdcc006c3977bddd9073",
        "1b15660c5cc4b0cc19f14a0b096413e6d8a3238e2f8d43588ca95887104c066a",
        "1b321004fbe2150b36534ba3d2db42b4f7db85bca0e15514128d18ea82ab575b",
        "1b44d7d1f5af952108097f1f2302a0d6e0e18e151eedc4d217857c1f15f6ce9d",
        "1c468dfff958ab5e0ba124c558e56f6d80969c394129410508673134698bbfbd",
        "1ccfc3658e39d18b6556485385a7b3c48446fbac7eb8dee730bd69c72906c208",
        "1d28d71a7de6f65c4e5746079d4e06d30735eff8db6db96b791acfc2ba2354ab",
        "1e2569b9f5a78394f8cee94a1d667df97ea87c80e4cc0d375f0e6f5392c7266f",
        "208139e46502dc7dcea74e9a38e12840f3aa150ca48eb630daa01b226bf1d424",
        "232efc816275ca8ff7e26b5bf5629dc38c88a9ca17d185659120e133267ba248",
        "253c891e08e7d38c92f77810c93e9b59b3fa7cc8c5deccaae6639c42a55393fb",
        "2553ba030362ca90b682d07908993abfd209cdaf516703f8b9501426097b65b4",
        "273a0f649472e35c3e68ba7a74389c4bb1c71e9d0955551dfb19d0e07e3d0351",
        "273b3612fdd11fdb4b2e933c766b0886049ee62eec6aaf951398e19ab79ee081",
        "2826793b43a03a58fdf560e829fe4d83a2d53f7219e2ba201d7c4fa926143f16",
        "28a6cdb95038edb084c4c3e010e9906e9972b33937187cfdf7ebc85c848b012e",
        "29dd922b999d01e1d889c763cb99744ef9521dc5faa91deca65d3fe9973b1f69",
        "2a0fd9607572c72b45e927c4b10bfdd2c7df55527b95ec2cbfbd60034813c771",
        "2ae75c24f47787541470716cf364d071daa31fad7079a85e7ebd9dfe076c59d9",
        "2d6fd843818274d96d8d776ea0f8727038133a1d0188d58a8ca69366278ab0bf",
        "2d8ebf4044da98c6ae2c403f868423e22c98ad1c8ac10bd40bc9ec4f166fa558",
        "2fe1a57921eb7930e26c312716a36693fdc5ab503164601db25352e4ecbcf75b",
        "3028bda9fc8f71a3835a8fb49f95bba957fb0aff5a8dabfd1a7362211ee01be3",
        "31a66427f96b35a11116e7a58caf88617dc4359c5c4e61a5bea4b94123f6a9af",
        "31f96dfac30bb5f7d4ba502497043ae51867b7f9a0474cec9e6aacb42df8efde",
        "32e323a72b1ab0acb1cdfd5e64ccd7165b6eb0c55e66a0e57713a58ab7706462",
        "34f7fb5fb1e9ca0f17daa3e17a409f6d5b0aba4be085e9e7c7e7e0fa489ac013",
        "35a741922bda5476dab4433a1f72f7aabc76b811dfc6f663b61d8da397837f75",
        "39a517d9f13eea9b6eef817e290932849ac4c7510486090d1d0d5746cb5ade1e",
        "3a58867472d669a73ee6b2bc20ed6ae0eb7862ccdc882ba8d4d91d8975a61e5f",
        "3ab062d16c074b4c0e02217e3c0b4e7dbad3273e3c82f68acdc6bca1ffaaecff",
        "3b5cee857a0c344afeedf695281797660790ff9630a83c84dad0e14e3d8fa28a",
        "3cea05cf294bddcdc94841572e2e407408146792ddb506ba96aebe6f848b0253",
        "3d11bddee15f456d69817c3cb64f246b23408cade3328c0b79e46b844b204abc",
        "3dc260814f435eb2c1f2f0fa8a557a4276df0ca74cac50295a316838d582126d",
        "3f210a04bc29555e0be326f6c5f2e19fcd28bd2c4b29859e40975f06c67185dc",
        "3f5618c78dbb1ad4ac8f523ba45485674aef67045fc720752688f33317e6d922",
        "42e0aaeebaaad2c07dbb0f2f5f713d704f5d7613b5ec943be04801fe3eada37a",
        "4679b65a94bdeecd0c8e3cae6fe146911a442c918109d9eb7862d459c97a4b42",
        "46df70ca2009c355d99dd2fb590fdec8e7323fae0e6164b17aa1b3039993e3e2",
        "475b116dd8f8b9e33f8c9aa2c3eb6e61aaed1458651e4bb6a80e652d09aa53ac",
        "4897644503048a2ae59136bd56e12f866aef4858d3bfa001592b4e27923cafef",
        "49c1ed6cd05098035917071abb8ef42609dae3b115851feb7f731dc27614c096",
        "4a22f1fe1005bb886868d34371afef4bbe9ff39aff61a215a9236d0311b2a2a0",
        "4bf96fcd9d3f5aba8c19b2607eb74411193267ecc409f65c0f946b5320d75168",
        "4c4f2538519701b594b37d7a5d65e14b8f4ba18a659ecd1f533c412df06ac468",
        "4d5f9981d4495f3acab3d68b8f0a06e7d11fcbf7a01577f0dd230e0dc9dd82b4",
        "4d7d507d01753f28adb6f112e3bc057911ef5cc095d5006e0a006f0d6ce8ac5c",
        "4f1126b9030872f8a75a4a4f11e27abaab52c888fe4c612272e9db8a0191a8c1",
        "4fb9842b8314ff415ec172eaba96d244160f5a30245dc81863380f7d19ad7d29",
        "506fa7018e1cc2a6b7cbbdb7d2372b05dfe5361abacca28c7240291289f0d08c",
        "50f1c244e343cd22aa8def160af4d0e627916153bc9f9074915d0156ca98c86e",
        "544bfec3fa8ebedd4001aacd04bd26a9ce7138f35fdeb5122aeaf339e0f0a1c3",
        "545b2d5cb424d1f01dbeff81ffc409a096a34a9df5007086689776373022f06f",
        "5817fef35749a60af542a28df8407e0b073a0d47a15580661f563e6dbca275d2",
        "592eb2f6d9b3130727095a253a73359f608b5df6f9baf3ea5fc8fbdafe723670",
        "59c7ca5987d3a4c3d3d8e2a5741d6390fba81f59ef60f8b434a8f6eddbd1a22f",
        "5a479d35ad7c93cfee5b1d93786def080d52ba98fb2a510dfcec54b185875d3f",
        "5ab3aa82e780393af275cfef2aa8528cecde70d4660de2171f03928358d844fe",
        "5aeaa68266a9c7f0f8060bf955e975501132d31628c2a4a7b68f2961b218d525",
        "5be6021b34cf6215be0a00b0d217e8f5d12385f9e7c26d94a4236d94e6216b2e",
        "5c70b878a05f1e275ee0109a03b17d545e47b645221057cc5602948fbec0f22d",
        "5e9495cdfdce914c0c05d3c3a5b21bd3d2f16f29a5f200cd9ea65c9702f67843",
        "5f1f74ddcec73016deff9a322b87451798912701f500ccd3623909a592c57d66",
        "5f34c2c0e1349c2d7c37d461d55a7b3b7535aa1bf75672cf777a34def1ea8b54",
        "5fe289f6a5bed91f5faa368922ae2680e001ef52c8820183ea1a887fb3c7083e",
        "5ff6947b7de36a88e6cf9810c732d108b2e97aa55adec60d97f88f430eda7671",
        "6014685c45c6c317621cadafdb10f6f3495774d248529d184030948184cb9c6a",
        "608108cd5aa7c07a388e3e5c2228ec58901c567c8a210affd5dfeb554a0085ce",
        "6132932bffa3b0c5828a8e4e372e22e3bb3b3de12af17161337fe98710f9386b",
        "616ee25c92732858b678ccb047787f43dc33e2ba5eadd0684da7b224d7e1d319",
        "6259814018e24d04ae7e3a9022eb512cabb3e8eb81df277784d55bbbc28914f4",
        "66555bc6426bdd3f4797caf76e4337763e5ec7c20f7b789d4cf754390eb1bb6f",
        "6887ed0a2afc7542e01f9b0518dfa72e74db8127992424316c896fe0c2dc3592",
        "6ab1e2d6565182f4491545327401644f3ca41c1c3d554165a96572f1647186d0",
        "703f27e92ecf664e8811b9514ee8e189bb508107761ed60ac7dd235215a2fa02",
        "710b8b768217bb3a43d705f886555b6c1f7b040ec66944f8369f812730e5dc8e",
        "72e0fbc7e904f8589b38de151ef9c0d5f4c81929b1705c9ffe805ddbc728d006",
        "72e55a25b9c7821283c7e8f1f9ebb54c6380e2808c28d9541003724bcaff9ce3",
        "73446d41c33e5cbe3fadff8bd738865e4a8a719721e4a621a0486e8d1db6a628",
        "73a379e7eb1bedbd05a358a6f5bf858551ea2e4e0c7a69856993ef3a120a14fb",
        "73c3df8e839df78c04e5c80788fe4a44e76c4a0c5bf997bf78b6b9767eab3ccd",
        "746b433fbc51ed2fc4cc2364510f12f8867bbf4333e23896307ea798a0e40ad3",
        "7503baecd7a30854ef5142213a496c6bcfebb769d17d7c32d4e52c2f5ef305fe",
        "7556b0d8c2a2509c0c149f082e66f067bb5533e3274159cfe5da95cb13300147",
        "7873169100e961cb7b5e495decbc0a9a6112f57b28e259573c1779e457c955eb",
        "78e57082829322aa7b603381b96fe3b7f5953130f8e34bb5bade81f878b6f4a5",
        "79b0fb722a99d1994bd637a2df39f398358c2a1391146e13d82aa3703b1f49d0",
        "79eb0d41ea7ebbf2c6b07c758a62140f6f660209afc7cd4ea876559676f98ff4",
        "7c24d0beef2b588f467719d0be7244356c29cb568cf09f1b7c2986bb19d91a4f",
        "7f5cb133b0f2ec43500550d6ef29b121ee2b950a550a80ea23f48727b1616d4b",
        "7fa8b8ae043f86a7b1ff9a23a9d457ffe4cfdb014eab91a862aa66af152af0ec",
        "8106cc970de01600ef8fd7b3d1d6e5fe6f6d1816edbe5f77da24b6b8ac8816eb",
        "8117c722013931a348070fa812024d0891bc56b6be080f34c320bd7e845790d8",
        "8191ed8a308e5368c042a256689e76cc0c5ecfce9efa2d32da01d2bb55ca9042",
        "82b72f2353a5a50208940486d1fc9162f7cc7781fbb2e04dffbe4e5a9fb371e8",
        "832166a9832f1f0e75b44a4ea45f3eb176916fc0cf89657691ec47f9c8e46a58",
        "847da89cf586bb7869bf4d4a2c001a436ce7ef3cba18d79a67fe8f299ce2efcd",
        "88762ada9e0e3536153af73810d2ccc1e1de5591c667a86d240d873e284ca64e",
        "888bb2f030e371f45214f337143bf6c6057e75d61c2a7d980ba3a0e8ea1bee4e",
        "88d5822ee6b00471074a5a5a35220fa45f9a599978be879f6b5afc1f3cf7a795",
        "895f07628ad8143e24aa66b3a292ecb5ea248ab2a6762a7fec625c76ea010a51",
        "8984bb8b247820689af00948b6e4482c9b9462c0e872115108c655c25eb6c63d",
        "89bbcec81b6c4e83d75330327648badd1c48832f1989a96bcbcb64b13ee90d28",
        "8a2407e92f304f446f26556b40eed5c198f4f8fc0b85f8505f3129cd211c982d",
        "8a8c378de9d76b553537b038e611d0f351bdd716740a559b8430ad9e97635d42",
        "8b85558cdac62b16d39ed0ab0d0035cd80f2f39cbb2893940c4e46fbed9c5089",
        "8cfcaf332fda51cdad9c178caae1312b143eb28e0507dbfcd341952a47608371",
        "8dadcb9356e095d8e1642d521f583ba7ec1d7ffa2a9b03839a707cdccec44cb0",
        "8f8b90d344c30d697643f786c3771982d7143efcfa9ad7571e4073eb01460035",
        "91be8e3550c81f83059dc1f9f36a8746f01dbb6b77fad82731104ad504fbb37e",
        "91f6f020f056ec7861fb19ccac00528242ef9490ad89f02b521e8bfe16322873",
        "94324c68f76b6544e4ed41bbc3fffcfdc49e27755d8427280a43f96c1ddf0c16",
        "948cda86e5a8a89349bf6656fb171200cf7d39f821055b0f7877626ff05d0d56",
        "94a8a31ac3f50e1f4abc457d8793d91d1cd5e60d765217c997f7aa936db5d2b6",
        "957998d0344cd98e4e9e16bf72f70e5234867a6e9a111642878d2d8fe398b6cb",
        "96d70d7374389116a59cbee140ac6f41869d532cbb34ab5b30f2ce54bea6b4ac",
        "96e65dba8e647aa17cc321f07ae40f2e790b9480a47e37507cfb5d4487ce6c90",
        "96fa8b3220f098de0a018b288f9484d6a2fb7089dec1e3018c6ad320da9124a8",
        "986b5d8b2eb28987715f44b12e875540457e8b04d85fcb1df296b9deb3ba5ce3",
        "99c43849896cb4c081735397c695db97424b19eef8e519963c3b6d3bd52e509c",
        "9a2cab4946fb7d39eeb9550495f4e0df44788789e54bd79c75b8028a78ae6de8",
        "9abc32c86b3f92409d3c0597ad20fed99f4710495a2f335e850499cc1a46677e",
        "9b3411574abc0ef4b4ccce075de73d2caf198fe060d0b459e396e04061284a4a",
        "9b42ad2932dbfa8ddf8bbece474d81c1fb295ad48a1e430dcfb44107cacb5c3c",
        "9c8254b9a783579a3fb8d024a7e5e8b25b32b749a94477589d17fd6034e0ac33",
        "9e906a61b4977720f53ffc53abc941c6c57072b3e5f34643f1b057d481ffdcf9",
        "a0fe84a36a9db8947aaa8f8094527b780c2214e33ecf0508a91cb5c18e1e0c65",
        "a2daa1520f1adc5dbe07f0adc26f5272c059af33f1fb55566abfccf2397fad94",
        "a33633da935dd95cb6809386559aff83036a659e7cfbc9e2433e94521f9cd011",
        "a4455c5b788c0d79a8520b7062cefd1154a60b7e12ba7c86d38784bc773e3f07",
        "a69588b43ddc03b3d9ddfa2a4c352ed9d65f4dcb1550b648ad2b77a185ab2228",
        "aa27afab03a0d2329a8bf34d2feda1d6ad3c0ad6ba9e829dac838d098f385250",
        "aa6338add5b8ac047788d6d1155f636f435a321d8873e90d70f5bfc75c02f094",
        "ab6197c38256514f59f7033898d555433eef1f0cadb26da69cc7f119db82d28e",
        "aba476cb68f5ab1c8afbe29d7d0adce7661a96495073536c28123e0026f55228",
        "ace327e63262362a8ee9949f342b69c7eb4a900839af9b0ef8b948c25c4228df",
        "afa877ee5856a55ffaf1e2a2f21fb93db8d5bbaf903dd63f5ececbb308f9daad",
        "b3067bda14f227675206085519d28cd1f77c7fc9924d127fb29271477e1c5f08",
        "b30aabfc1e98c47eafc8a276a976c31d35bde974a73c25b6af9b1199d37d0e9d",
        "b5881d8288a4a9bba8cb1477491f891889624b2d00d9c47904efe535b547a786",
        "b5a1275aa03465a8d160000f3031bb8b0b10ee79db54a00d6c23b1fcb2cd0578",
        "b665a53bc58df3b3b5f7af37e4b3b97911296d7c7f6b8962a3691b702b28310a",
        "b6a87dd8b0e2658fc630fbef1cdc1452a0e7e9022950f16b1453bb1d7977e772",
        "b6fd2d15915f71ac66ba26415c99f4c2ba20bf9d1062447a521bef9c58c8f808",
        "b9440fad199ba1e47229f4b7c915c23ddf36027b2d183ad0831bc8d13169c887",
        "b9b7829a8a586c37901beee5eeccf74d4d767fdf2f5ed3ac4e29936cac0038dd",
        "b9ca8c6d93c01861d2aaf8b5ac0c6b6e6aa6afaafd453bf628b9579babcddc76",
        "b9e84896bc63efae586ec3593cebebf874845f342710e48083784d4bec7c22ef",
        "bad3756f41f329889826e9cb3ad90a59ced680c53fdebebdbfeb25a5efbe6823",
        "bb7038e744936de8b226ba7045b42e03b82089c8477b574f373deec46365bd1b",
        "bc32f27d48f79b81e896a4e055b1e9eea0d45e3a1b61dd79e0ee94c55ce51bd5",
        "bc7860bcc252863069978134482c9dfd09dd824f6ab2074dd74fcc2a89abb09a",
        "bf57b9850316c6efae310e33f5fb1c20341e578b7522b7dc25da573febc92b0e",
        "c0866c7077cd848400229e5f4806e84584ffaa431352c1b17490c671cfa2028a",
        "c0c0ffc3032cd870345a4835c19b6daa72dc960aaad03e066dd10b0cc5923a0e",
        "c1e9b2b877222f63190b94d8b23bb50ca74384df1a41f4aec0bf22544e87855a",
        "c2341af42780278207faade410dd6f24c92db55e019b6a41ab334eabbb308281",
        "c26c23dcafc4849775e604994a58e105073eb0be6bebdb35396493c4b670cf50",
        "c28436f5afda70dc257daa67e74394153e4cf72124428458c4047613a91441f3",
        "c2c67dd8560020b3dec38260d58dbfa677f880661eac52ee6fe19a8cc1d4acab",
        "c48999cfbdba8cdc89c43dbfd26d364a4667ba1df01fa7c314458a4bdb517f04",
        "c4fe9152160f8c096d39ea51e071b1aaa9f06add7c4b12ba72bd5ac823daf3a7",
        "c5422ab3df7d631d2a61a795bf423636ea53d2794bdbfe7531240e13de46048b",
        "c7ae622aa8122d0fe56b2d83c4daf078c98353a552a5759838b5a10b7e57cc1b",
        "c7e6f90f898ee7d814a28ce52a62f8ca905e9b08a97ab673ab70466299837912",
        "c8c6f127a3daee05fae1d72e0e247145dd55c5e48a7050e0d9eb4d88caaa15c9",
        "ca0c1b9b183e3d9cf667425bd89bf5e8f6aa27ff7e290cbcf6cb79ff548dddc2",
        "cbc64b1dc95689d46c1ebca99af6efcdbde1882da29d6f4453dd30ba43bae71d",
        "cbeba9a414037bbedb58de38e3a9cc21851caa76740d804b0097ddc9b06e37e9",
        "cc73a86cc2425aec7bde66c7ea8b09ee24b5bdc73aa44301ee7cf8cdb80b658d",
        "d07787aa1b85893e2e6651219e5aeb2a20adf579e4e3e89c81d4efca6ffb22d7",
        "d1ede66eb21c3a33629bca9c5657fb91ab6e80d4abf931f6227207860ffc8aa2",
        "d2b458aea424ddeb1742959d289dbfc0dcd56f655ff351eed13266454183fd38",
        "d2ef8244560186eeec0590162ddac71b05da30d6ca70b77a297293a6a12bfa0c",
        "d3393b28d5604adcecdbfddcbcbfb905f16b79e22fab323bb28d2b5ebd33ecec",
        "d3feb0713321e85dc6fcf1c6832c64460e861a0e30b6264ce4588f3c0909dff5",
        "d473fff216561a365efbb79b37458ef4e212b6aab8e407fd089d1d107306291b",
        "d493d3782c6961ce86471087691cadbc2e80e26945f45f94ca9c909c3aa04573",
        "d5b5e77a044716cab7a49a87e38249146aa62570e21ebfa60ae59bad4aa3f051",
        "d7fd8bb838df7a05bc9affe99355aa29b193b9aae4c99267e0be39660cbd1aa7",
        "d8c7813f6a8e718f2293c026cdcb18e91d575e2d10954eca3d51a2c3e107a628",
        "d9b45fc8dccf175ad30d9da2d0a737fbc7a286c7d4d9f6ddfbdada2cb4852497",
        "d9c2d8ae83e76ea60311b07b1604857871900103a37d5e75b3ae6b5a698c6607",
        "d9ce09ece430dbd40402ee56f99205c4d7462fcaaf9227325bd1a3a9a34db07e",
        "da8f48c555918a2e379fd760cdf7e1c8831b535672d0c32ed1c4f4e9708ae94a",
        "daceaf4f08df78dda339e4a9f6a4180479649bab02665e855d2482c66bdd1730",
        "dbd6a6663bde993aa055120857f5bb805a301f367246151238e6ba043de547a2",
        "dd65d72c9eaafce94ab8b9d88d9d39b2b4614145a322259014c13c071027234c",
        "de8a0f50733f9462197cc53632fec586f5f820172357a81309e7cd6531f150f0",
        "ded105cd31ff508f07ccc63a9a6c7be4de182eade00fd509146f1e643c9c85fd",
        "df5c10b67d4dd33f7bd20e427e44249564563074ba6054d657870214c7aec4d1",
        "df7a43af1e4cb9b81578f37c674b1dafe451aabc53c067faa227d0d205e85fa1",
        "e00a55a0bdfd7e3cc5177e70c5fbcc80643721d91b7bdc8a08276bd572d2467b",
        "e1d18a2aaa986a541a8a2b1a17eb7cdcd18364def7d61d465d094e175f27b236",
        "e283b1763458e38db660166ac51a0f1d89c44d826ae0925303d260ac7b3adbd1",
        "e2f3a2dd6462606f4d8a3c94769436ba805f5c4b27b1ff3f7fed7edbff86525b",
        "e522a21476f64b641d102af31d70e3238d5fd04a5077e531f66bd24e7d24d782",
        "e597fc5b6208151f18a6cf864c831d9bc38f1d3609674ddf33184ac5e7a6681a",
        "e7bc95c5fcb5004ad60aa9f1aad65811119ed13e763c392c420973668fc27f3b",
        "e8c9741f154f8e29c3e39c4f010f02341202b1fcd63b458c2c2c86f93054b3a9",
        "e9bb57f2d72211479ec3b3e0a5a5e8b735fe539a49199eb26c3c33c422a4d31a",
        "ea9f4ff85cac7f9a86c2962495e0e359fd84597ba674e17d95bad54a7907b602",
        "eb4864e7fccb00f39200300db413f97cc057669752ca58146dc3916c434ad143",
        "ebc3fb29a884129eb328b004b8d4e168c69c222a0f2b1c08cd30e8bc3e1af198",
        "ec67c8d7cfab912df2680d0eca4712a98a38ffe860d9ec22541c4393690d7c9e",
        "ec7d8493e21d714694efcf5b3b5ef78e359894028d3fbe3c1ea26ba8d9335460",
        "ed0150a117024f6bb87c9f86070abc65477c19fbec5bac1269de109cb1dc9b9e",
        "ee1388ca54eb3c9864bb31450ce77ea612dfef09dfabbd2a7a9a55ae9774a04d",
        "ef5356ac121eaa04827f7198841d76d848a46f57f60453f6a9803998961d4db7",
        "efc460531bf3d715d46d97105dc224333006e115abd35b9745e1405e8989e7b9",
        "efd9419e49b2c383cf29898d6ab9beff186072cf2433a2f1e0035cfea715324f",
        "eff23f14844c2f0053e2c01a68e3eb6351bf950ffdc2fd8e8d911f795fcead78",
        "f14fa9a56b1fab9da20999c5c2c9067e6de77ce46968899c42f1014104c9f4c5",
        "f1a76078263a5f1b2f5403625b70ca927eb6f7855fa44793b0c6dd995c25de4d",
        "f35aa24fbf473f488d7221178581fd33a0fd641053feef1c56ab65edff205ff3",
        "f5241b26ca4cc7d039d184f4ed8f940b58f718edf6879840b2f4a305cf7fb8ec",
        "f5e2e7424328e617cfd2539f37774f3e6bb6959e4ff4ebce7cd1ed483a84596f",
        "f6f891cbe6a092eccc8d6a064b6cc05eca9c17c8f356972186980909ddaef6f3",
        "f71f536daebedbb6fe898c59ae59ff6e9241c7acbe0d80ca03b832ad29c4df66",
        "f87344f741f7382794c4325622fd22f8cb7dceb1c79eaeadf2ff81479f12eb9b",
        "f8cec72b734d56d008dc57d0297de7e325fe95543248dde6a6d0e7ce4d836356",
        "f9920bb551eb677e1e7fc3480fde87d186117d9c3bd278f573000668b6e1f8db",
        "fa36bbe0816b99f3a0c8915e4bc975b8cbe2525955e04c37004b3d1ef98fe007",
        "fa516e7d903657d1f7c9b96fad96b3c7e40f1bf6cc6c735f4e36d5acf0ea7e0e",
        "fac90c6a2409c5ab20a4c3c76540083558156782d22ba602586f97c8b02962c0",
        "faf970fd6bbadcf3bc84bc82fef786758b31b6a00e2ebac4baa61db294ba8d28",
        "fbe96bddea0277c83c10841ca5566bc9586512c7ed8a0f41d140a766d0e6061c",
        "fc1421a5487c7065a07c926f5c9e3529245116da7ae7ae672a749c1294e1fa90",
        "fe66fb6919d96378fd5a2c65ce70e78c92c181258f301c407dc1674050a25590"
      ],
      // Office accounts (the CSC office Gmails and csc@ust.edu.ph) may sign in to the Members Hub
      // even though most aren't @ust.edu.ph. SHA-256 hashes, like the lists above.
      // Owners manage this list in Admin → People & access → Accounts & roles.
      officeSha256: [
        "1ec86fefba43fc726c958ad5d105f567a70d7d2fbc50cff5dfe42d98d63555a2",
        "cc33b44633c0c3df2cc9ecfbd1de03e355a44a06d338e75adca64d18ac39e5ee",
        "c408e9b908c3520bb27289612e350c684a755025e66f550bb43cb42ee93c9987",
        "721649bc23bd411c4ae2090f330e372d5a2e88564bc2caa40451664da8eea030",
        "a0114da74358c34a2490c4c934481dd4bda4e788876701b91156b381ae210ccc",
        "23c3da0a567676fe4b31057e075383c6a3561b4aa34c7a69bc568ae70fbb53a9",
        "a70478d413fc5b977d5ce5a765ecc14ddead90d0ce5490734f461f22d4430fae",
        "b499b41d1d0f937876af7e92b3c9b79f8452fcd3bd39cbbd88548dd7df41048b",
        "fb81bb657415de81bdc091d5cb9523ce9ba21f882c95724dc917ad8976c74ee5",
        "8928578f4d8c67ce1b7c28d192e20e7f421f2dfe338241b2497a513caec35c67",
        "9e4f6d93ee4d5c83695dd6b464e6a9ad266c67a30d4c57fc6392d2d73ecd4760",
        "23811e5b391c83ea70b25200dd11850c34d480f730453cc8074f72bdb5dbfaff",
        "2ebdd213b385057bd3971cd23fc20fbe0c6404bb142660e6b1cf7becb9f53702"
      ],
      helpEmail: "ustcsc.humanresources@gmail.com",
      sessionHours: 8
    },
    // Admin page sign-in. Owners: the OPRO office account (ustcsc.publicrelationsoffice@gmail.com)
    // and csc@ust.edu.ph, stored as SHA-256 hashes like the lists above. Owners can open Admin,
    // the Members Hub, and manage who has Members Hub access.
    // Any Google account may be used here, not only @ust.edu.ph.
    // ownerSha256: accounts that can always open Admin (make a hash with tools/hash-emails.py).
    // allowOpro: true also lets Admin, Marketing and Communications members in with their UST account.
    // the term staff access was last reviewed for (Admin → Accounts & roles)
    accessReviewed: "",
    admin: {
      ownerSha256: ["fb81bb657415de81bdc091d5cb9523ce9ba21f882c95724dc917ad8976c74ee5", "2ebdd213b385057bd3971cd23fc20fbe0c6404bb142660e6b1cf7becb9f53702"],   // OPRO office Gmail, csc@ust.edu.ph
      ownerLabel: "OPRO office account",
      // Admin access: every Admin tab, including Accounts & roles (same as owners, except
      // only an owner can add or remove owners). PRO and OPRO coordinators.
      adminSha256: [
        "b9440fad199ba1e47229f4b7c915c23ddf36027b2d183ad0831bc8d13169c887",
        "b30aabfc1e98c47eafc8a276a976c31d35bde974a73c25b6af9b1199d37d0e9d",
        "0757cb1802ab472a3b2c2af10c3166778e669bb472951a3d43b88a47bd2cca2b"
      ],
      // Marketing access: Posts tabs only. OPRO Marketing and Promotions Committee.
      marketingSha256: [
        "7556b0d8c2a2509c0c149f082e66f067bb5533e3274159cfe5da95cb13300147",
        "1b321004fbe2150b36534ba3d2db42b4f7db85bca0e15514128d18ea82ab575b",
        "d493d3782c6961ce86471087691cadbc2e80e26945f45f94ca9c909c3aa04573",
        "1ccfc3658e39d18b6556485385a7b3c48446fbac7eb8dee730bd69c72906c208",
        "ed0150a117024f6bb87c9f86070abc65477c19fbec5bac1269de109cb1dc9b9e",
        "cbc64b1dc95689d46c1ebca99af6efcdbde1882da29d6f4453dd30ba43bae71d",
        "4d5f9981d4495f3acab3d68b8f0a06e7d11fcbf7a01577f0dd230e0dc9dd82b4",
        "8f8b90d344c30d697643f786c3771982d7143efcfa9ad7571e4073eb01460035",
        "5ab3aa82e780393af275cfef2aa8528cecde70d4660de2171f03928358d844fe",
        "f9920bb551eb677e1e7fc3480fde87d186117d9c3bd278f573000668b6e1f8db",
        "28a6cdb95038edb084c4c3e010e9906e9972b33937187cfdf7ebc85c848b012e",
        "8106cc970de01600ef8fd7b3d1d6e5fe6f6d1816edbe5f77da24b6b8ac8816eb",
        "ec7d8493e21d714694efcf5b3b5ef78e359894028d3fbe3c1ea26ba8d9335460"
      ],
      // Communications access: Posts and Services tabs. OPRO Communications and Internal Affairs Committee.
      commsSha256: [
        "bc7860bcc252863069978134482c9dfd09dd824f6ab2074dd74fcc2a89abb09a",
        "96e65dba8e647aa17cc321f07ae40f2e790b9480a47e37507cfb5d4487ce6c90",
        "59c7ca5987d3a4c3d3d8e2a5741d6390fba81f59ef60f8b434a8f6eddbd1a22f",
        "475b116dd8f8b9e33f8c9aa2c3eb6e61aaed1458651e4bb6a80e652d09aa53ac",
        "8984bb8b247820689af00948b6e4482c9b9462c0e872115108c655c25eb6c63d",
        "5ff6947b7de36a88e6cf9810c732d108b2e97aa55adec60d97f88f430eda7671",
        "8191ed8a308e5368c042a256689e76cc0c5ecfce9efa2d32da01d2bb55ca9042",
        "986b5d8b2eb28987715f44b12e875540457e8b04d85fcb1df296b9deb3ba5ce3",
        "6887ed0a2afc7542e01f9b0518dfa72e74db8127992424316c896fe0c2dc3592",
        "592eb2f6d9b3130727095a253a73359f608b5df6f9baf3ea5fc8fbdafe723670",
        "32e323a72b1ab0acb1cdfd5e64ccd7165b6eb0c55e66a0e57713a58ab7706462"
      ],
      // Old Promoted events list: no longer used; Marketing has this access (manage promos, endorse requests)
      promoSha256: [],
      // Executive Board: reads and replies to students' messages (Members Hub → Messages)
      ebSha256: [],
      // Marketing and Communications Directors: endorse their committee's changes (Admin → Accounts & roles)
      mkdirSha256: [],
      commsdirSha256: [],
      allowOpro: true,
      // largest photo file Admin accepts, in MB (photos are shrunk before saving)
      photoMaxMb: 10,
      // most each photo may take once saved, in KB (about 3,000 photos fit in the free 1 GB at 350)
      photoKeepKb: 350,
      sessionHours: 8
    },
    processes: [
      { title: "General Workflow Framework", text: "How projects move through the council, from proposal to completion.", url: "https://canva.link/go4qqsmmevbccj0", owner: "Executive Board" },
      { title: "HR Committee SOPs", text: "SOP-HR-04: how HR receives, codes and tracks every UJRF.", url: "https://docs.google.com/document/d/1I3fb9mZTPyJGyUOgzABlkJULvFevm6wv6uk_uIAJWJc/edit?tab=t.0", owner: "Human Resources" },
      { title: "The CSC Orbit", text: "Office and council directories, the CSC calendar, the project tracker and the UJRF tracker.", url: "https://docs.google.com/spreadsheets/d/1YElo7NrpFjbzsGn2xCsLoM0Gufu0jZvtEayjmgo2wOE/edit", owner: "Office of the Chief-of-Staff" },
      { access: "opro", title: "Brand Kit and Pubmat Templates", text: "Logos, colours and templates for A.Y. 2026-2027 materials.", url: "", owner: "OPRO Creatives" }
    ]
  },

  // HR reporting - on the members-only "Requests & reports" page. Each report opens
  // an on-site form; sending emails it to the HR address below.
  hr: {
    email: "ustcsc.humanresources@gmail.com",
    intro: "Report attendance, concerns and status changes to the Human Resources Committee under the Office of the Chief-of-Staff.",
    reports: [
      { id: "report-member", title: "Report a Member", text: "Report a CSC officer or staff member for misconduct or a breach of council rules. Reports go only to the HR heads and are handled confidentially.", tag: "Confidential", featured: true },
      { id: "absence", title: "Absence or Excuse Notice", text: "Can't attend a meeting, event or duty? Let HR know before it happens.", tag: "Attendance" },
      { id: "attendance", title: "Attendance Report", text: "Directors and coordinators: submit your committee's attendance after each meeting or event.", tag: "Attendance" },
      { id: "leave", title: "Leave of Absence", text: "Request a temporary break from council duties.", tag: "Status" },
      { id: "feedback", title: "Feedback and Evaluation", text: "Share feedback on your office, committee or the council's work.", tag: "Feedback" },
      { id: "resignation", title: "Resignation", text: "Formally step down from your post or committee.", tag: "Status" }
    ]
  },

  // UJRF / OPRO Services (shown in the Members Hub)
  ujrf: {
    formUrl: "https://docs.google.com/forms/d/e/1FAIpQLSe9tSl2xzs0GvLReiqPFo_tkJoiNDYgzrKgpHjmAjMLAW3laQ/viewform",
    guidelinesUrl: "#", // ← link to the UJRF process guidelines document (optional)
    orbitUrl: "https://docs.google.com/spreadsheets/d/1YElo7NrpFjbzsGn2xCsLoM0Gufu0jZvtEayjmgo2wOE/edit",      // ← link to The CSC Orbit tracking sheet (optional)
    hours: "Requests are processed 7 AM to 7 PM, Monday to Saturday.",
    steps: [
      { title: "Submit the UJRF", text: "One form per project: put every committee you need in a single submission, at least one month ahead and within each committee's lead time." },
      { title: "Logging and Coding", text: "The HR member on duty records your request and gives it a tracking code, such as UJRF-OCOS-01." },
      { title: "Notification", text: "HR adds the OIC, project heads and committee directors to a Project Coordination Group on the CSC Community Chat and posts the request there." },
      { title: "Processing", text: "Clarifications, timelines and draft reviews happen in the group. Track progress in The CSC Orbit." },
      { title: "Completion", text: "Once every deliverable is turned over, HR marks the UJRF completed and archives it." }
    ],
    checklist: [
      "Project title and short description",
      "Name of Project Head and contact person",
      "Every committee and deliverable you need, in one submission",
      "Event or release date at least one month away",
      "Approved project proposal (if required)"
    ]
  }
};
