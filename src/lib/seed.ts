export const SEED: any = {
 "accounts": [
  {
   "id": "s1",
   "name": "Demo Administrator",
   "username": "admin",
   "password": "demo123",
   "role": "admin",
   "classes": [],
   "active": true
  },
  {
   "id": "s2",
   "name": "Demo Teacher",
   "username": "teacher",
   "password": "demo123",
   "role": "teacher",
   "classes": [
    "Primary 4",
    "JSS 2"
   ],
   "active": true
  },
  {
   "id": "exam",
   "name": "Demo Exam Officer",
   "username": "exam",
   "password": "demo123",
   "role": "exam-officer",
   "classes": [],
   "active": true
  },
  {
   "id": "admissions",
   "name": "Demo Admission Officer",
   "username": "admission",
   "password": "demo123",
   "role": "admission-officer",
   "classes": [],
   "active": true
  },
  {
   "id": "finance",
   "name": "Demo Finance Officer",
   "username": "finance",
   "password": "demo123",
   "role": "finance-officer",
   "classes": [],
   "active": true
  },
  {
   "id": "student",
   "name": "Fatima Abdullahi",
   "username": "student",
   "password": "demo123",
   "role": "student",
   "classes": [],
   "admissionNo": "YARA/2024/012",
   "photo": "/assets/default-student-photo.png",
   "active": true
  }
 ],
 "payments": [
  {
   "id": "p1",
   "studentName": "Fatima Abdullahi",
   "admissionNo": "YARA/2024/012",
   "className": "Primary 4",
   "term": "First Term",
   "session": "2025/2026",
   "amountPaid": 65000,
   "totalDue": 69000,
   "status": "Partial",
   "date": "2025-09-10",
   "receiptNo": "RCT-1001"
  },
  {
   "id": "p2",
   "studentName": "Musa Sani",
   "admissionNo": "YARA/2023/041",
   "className": "JSS 2",
   "term": "First Term",
   "session": "2025/2026",
   "amountPaid": 79000,
   "totalDue": 79000,
   "status": "Paid",
   "date": "2025-09-08",
   "receiptNo": "RCT-1002"
  },
  {
   "id": "p3",
   "studentName": "Aisha Bello",
   "admissionNo": "YARA/2025/003",
   "className": "Pre Nursery",
   "term": "First Term",
   "session": "2025/2026",
   "amountPaid": 0,
   "totalDue": 50000,
   "status": "Unpaid",
   "date": "2025-09-12",
   "receiptNo": "RCT-1003"
  },
  {
   "id": "p4",
   "studentName": "Ibrahim Yakubu",
   "admissionNo": "YARA/2022/088",
   "className": "SSS 2",
   "term": "First Term",
   "session": "2025/2026",
   "amountPaid": 95000,
   "totalDue": 95000,
   "status": "Paid",
   "date": "2025-09-05",
   "receiptNo": "RCT-1004"
  }
 ],
 "roster": [
  {
   "admissionNo": "YARA/2024/012",
   "name": "Fatima Abdullahi",
   "className": "Primary 4",
   "gender": "Female",
   "status": "Active"
  },
  {
   "admissionNo": "YARA/2023/041",
   "name": "Musa Sani",
   "className": "JSS 2",
   "gender": "Male",
   "status": "Active"
  },
  {
   "admissionNo": "YARA/2022/088",
   "name": "Ibrahim Yakubu",
   "className": "SSS 2",
   "gender": "Male",
   "status": "Active"
  },
  {
   "admissionNo": "YARA/2025/003",
   "name": "Aisha Bello",
   "className": "Pre Nursery",
   "gender": "Female",
   "status": "Active"
  },
  {
   "admissionNo": "YARA/2024/013",
   "name": "Zainab Ali",
   "className": "Primary 4",
   "gender": "Female",
   "status": "Active"
  },
  {
   "admissionNo": "YARA/2024/014",
   "name": "Samuel John",
   "className": "Primary 4",
   "gender": "Male",
   "status": "Active"
  },
  {
   "admissionNo": "YARA/2024/015",
   "name": "Blessing Danladi",
   "className": "Primary 4",
   "gender": "Female",
   "status": "Active"
  },
  {
   "admissionNo": "YARA/2024/016",
   "name": "Usman Garba",
   "className": "Primary 4",
   "gender": "Male",
   "status": "Active"
  },
  {
   "admissionNo": "YARA/2023/042",
   "name": "Hafsat Yakubu",
   "className": "JSS 2",
   "gender": "Female",
   "status": "Active"
  },
  {
   "admissionNo": "YARA/2023/043",
   "name": "David Peter",
   "className": "JSS 2",
   "gender": "Male",
   "status": "Active"
  },
  {
   "admissionNo": "YARA/2023/044",
   "name": "Maryam Suleiman",
   "className": "JSS 2",
   "gender": "Female",
   "status": "Active"
  },
  {
   "admissionNo": "YARA/2022/089",
   "name": "Chidinma Eze",
   "className": "SSS 2",
   "gender": "Female",
   "status": "Active"
  },
  {
   "admissionNo": "YARA/2025/004",
   "name": "Ibrahim Bello",
   "className": "Pre Nursery",
   "gender": "Male",
   "status": "Active"
  }
 ],
 "attendance": [
  {
   "id": "a1",
   "date": "2025-09-15",
   "className": "Primary 4",
   "term": "First Term",
   "session": "2025/2026",
   "markedBy": "Mrs. Aisha M.",
   "markedAt": "2025-09-15T08:10:00.000Z",
   "entries": [
    {
     "studentName": "Fatima Abdullahi",
     "status": "Present"
    },
    {
     "studentName": "Zainab Ali",
     "status": "Present"
    },
    {
     "studentName": "Samuel John",
     "status": "Late"
    },
    {
     "studentName": "Blessing Danladi",
     "status": "Present"
    },
    {
     "studentName": "Usman Garba",
     "status": "Absent"
    }
   ]
  },
  {
   "id": "a2",
   "date": "2025-09-15",
   "className": "JSS 2",
   "term": "First Term",
   "session": "2025/2026",
   "markedBy": "Mr. Ibrahim K.",
   "markedAt": "2025-09-15T08:15:00.000Z",
   "entries": [
    {
     "studentName": "Musa Sani",
     "status": "Present"
    },
    {
     "studentName": "Hafsat Yakubu",
     "status": "Present"
    },
    {
     "studentName": "David Peter",
     "status": "Present"
    },
    {
     "studentName": "Maryam Suleiman",
     "status": "Absent"
    }
   ]
  }
 ],
 "assessments": [
  {
   "id": "demo-maths-paper",
   "title": "Number Skills",
   "subject": "Mathematics",
   "className": "Primary 4",
   "kind": "Exam",
   "term": "First Term",
   "session": "2025/2026",
   "instructions": "Select one answer for each question.",
   "duration": 15,
   "opensAt": "",
   "closesAt": "",
   "status": "Published",
   "author": "Demo Exam Officer",
   "authorId": "exam",
   "reviewer": "Demo Exam Officer",
   "questions": [
    {
     "id": "demo-q1",
     "prompt": "What is the place value of 7 in 3,742?",
     "options": [
      "7",
      "70",
      "700",
      "7,000"
     ],
     "correct": 2
    },
    {
     "id": "demo-q2",
     "prompt": "What is 245 + 378?",
     "options": [
      "523",
      "613",
      "623",
      "633"
     ],
     "correct": 2
    },
    {
     "id": "demo-q3",
     "prompt": "Which is the smallest common multiple of 6 and 8?",
     "options": [
      "12",
      "24",
      "32",
      "48"
     ],
     "correct": 1
    }
   ]
  }
 ],
 "results": [
  {
   "id": "demo-primary",
   "admissionNo": "YARA/2024/012",
   "studentName": "Fatima Abdullahi",
   "className": "Primary 4",
   "classArm": "A",
   "gender": "Female",
   "position": "8th",
   "classSize": 30,
   "nextTermFees": 7000,
   "subjects": [
    {
     "subject": "English",
     "arabic": "اللغة الإنجليزية",
     "ca1": 13,
     "ca2": 12,
     "exam": 58,
     "total": 83
    },
    {
     "subject": "Mathematics",
     "arabic": "الحساب",
     "ca1": 14,
     "ca2": 13,
     "exam": 63,
     "total": 90
    },
    {
     "subject": "Basic Science",
     "arabic": "العلوم الأساسية",
     "ca1": 12,
     "ca2": 11,
     "exam": 52,
     "total": 75
    },
    {
     "subject": "Handwriting",
     "arabic": "الكتابة",
     "ca1": 13,
     "ca2": 12,
     "exam": 57,
     "total": 82
    },
    {
     "subject": "Social Studies",
     "arabic": "الدراسات الاجتماعية",
     "ca1": 12,
     "ca2": 11,
     "exam": 55,
     "total": 78
    },
    {
     "subject": "Civic Education",
     "arabic": "التربية المدنية",
     "ca1": 12,
     "ca2": 12,
     "exam": 57,
     "total": 81
    },
    {
     "subject": "P.H.E.",
     "arabic": "التربية البدنية والصحية",
     "ca1": 10,
     "ca2": 9,
     "exam": 46,
     "total": 65
    },
    {
     "subject": "Verbal Reasoning",
     "arabic": "الاستدلال اللفظي",
     "ca1": 11,
     "ca2": 10,
     "exam": 51,
     "total": 72
    },
    {
     "subject": "Quantitative Reasoning",
     "arabic": "الاستدلال الكمي",
     "ca1": 11,
     "ca2": 10,
     "exam": 48,
     "total": 69
    },
    {
     "subject": "Computer Studies",
     "arabic": "علوم الحاسوب",
     "ca1": 0,
     "ca2": 0,
     "exam": 0,
     "total": 0
    },
    {
     "subject": "Islamic Studies",
     "arabic": "الدراسات الإسلامية",
     "ca1": 12,
     "ca2": 11,
     "exam": 53,
     "total": 76
    },
    {
     "subject": "Hadith / Azkar",
     "arabic": "الحديث والأذكار",
     "ca1": 10,
     "ca2": 9,
     "exam": 46,
     "total": 65
    },
    {
     "subject": "Al-Qur'an",
     "arabic": "القرآن الكريم",
     "ca1": 14,
     "ca2": 13,
     "exam": 65,
     "total": 92
    },
    {
     "subject": "Arabic / Huruf",
     "arabic": "العربية والحروف",
     "ca1": 11,
     "ca2": 10,
     "exam": 49,
     "total": 70
    },
    {
     "subject": "Khattu",
     "arabic": "الخط",
     "ca1": 9,
     "ca2": 9,
     "exam": 42,
     "total": 60
    },
    {
     "subject": "Islamiyyat",
     "arabic": "الإسلامية",
     "ca1": 11,
     "ca2": 11,
     "exam": 52,
     "total": 74
    }
   ],
   "totalScore": 1132,
   "average": 70.8,
   "term": "First Term",
   "session": "2025/2026",
   "termEnds": "2025-12-12",
   "nextTermBegins": "2026-01-12",
   "teacherComment": "Takes part in lessons. Regular revision will help build confidence.",
   "conduct": "Satisfactory",
   "uploadedBy": "Demo Staff",
   "uploadedAt": "2025-12-15T09:00:00.000Z",
   "examApproval": {
    "by": "Demo Exam Officer",
    "at": "2025-12-15T09:00:00.000Z"
   },
   "release": {
    "by": "Demo Administrator",
    "at": "2025-12-15T09:00:00.000Z"
   }
  },
  {
   "id": "demo-junior",
   "admissionNo": "YARA/2023/041",
   "studentName": "Musa Sani",
   "className": "JSS 2",
   "gender": "Male",
   "position": "12th",
   "classSize": 27,
   "nextTermFees": 8000,
   "subjects": [
    {
     "subject": "English",
     "arabic": "اللغة الإنجليزية",
     "ca1": 11,
     "ca2": 10,
     "exam": 49,
     "total": 70
    },
    {
     "subject": "Mathematics",
     "arabic": "الحساب",
     "ca1": 10,
     "ca2": 9,
     "exam": 45,
     "total": 64
    },
    {
     "subject": "Basic Science",
     "arabic": "العلوم الأساسية",
     "ca1": 10,
     "ca2": 9,
     "exam": 47,
     "total": 66
    },
    {
     "subject": "National Value",
     "arabic": "القيم الوطنية",
     "ca1": 7,
     "ca2": 7,
     "exam": 34,
     "total": 48
    },
    {
     "subject": "Computer Studies",
     "arabic": "علوم الحاسوب",
     "ca1": 9,
     "ca2": 9,
     "exam": 43,
     "total": 61
    },
    {
     "subject": "Pre-Vocational Studies",
     "arabic": "الدراسات ما قبل المهنية",
     "ca1": 9,
     "ca2": 8,
     "exam": 41,
     "total": 58
    },
    {
     "subject": "Business Studies",
     "arabic": "الدراسات التجارية",
     "ca1": 8,
     "ca2": 8,
     "exam": 39,
     "total": 55
    },
    {
     "subject": "Islamic Studies",
     "arabic": "الدراسات الإسلامية",
     "ca1": 11,
     "ca2": 11,
     "exam": 52,
     "total": 74
    },
    {
     "subject": "Al-Qur'an",
     "arabic": "القرآن الكريم",
     "ca1": 9,
     "ca2": 9,
     "exam": 42,
     "total": 60
    },
    {
     "subject": "Arabic",
     "arabic": "اللغة العربية",
     "ca1": 6,
     "ca2": 6,
     "exam": 29,
     "total": 41
    },
    {
     "subject": "Hadith",
     "arabic": "الحديث",
     "ca1": 7,
     "ca2": 6,
     "exam": 32,
     "total": 45
    },
    {
     "subject": "Islamiyyat",
     "arabic": "الإسلامية",
     "ca1": 8,
     "ca2": 7,
     "exam": 37,
     "total": 52
    }
   ],
   "totalScore": 694,
   "average": 57.8,
   "term": "First Term",
   "session": "2025/2026",
   "termEnds": "2025-12-12",
   "nextTermBegins": "2026-01-12",
   "teacherComment": "Takes part in lessons. Regular revision will help build confidence.",
   "conduct": "Satisfactory",
   "uploadedBy": "Demo Staff",
   "uploadedAt": "2025-12-15T09:00:00.000Z",
   "examApproval": {
    "by": "Demo Exam Officer",
    "at": "2025-12-15T09:00:00.000Z"
   },
   "release": {
    "by": "Demo Administrator",
    "at": "2025-12-15T09:00:00.000Z"
   }
  },
  {
   "id": "demo-senior",
   "admissionNo": "YARA/2022/088",
   "studentName": "Ibrahim Yakubu",
   "className": "SSS 2",
   "gender": "Male",
   "position": "4th",
   "classSize": 13,
   "nextTermFees": 10000,
   "subjects": [
    {
     "subject": "English",
     "arabic": "اللغة الإنجليزية",
     "ca1": 11,
     "ca2": 10,
     "exam": 49,
     "total": 70
    },
    {
     "subject": "Mathematics",
     "arabic": "الحساب",
     "ca1": 8,
     "ca2": 7,
     "exam": 35,
     "total": 50
    },
    {
     "subject": "Biology",
     "arabic": "علم الأحياء",
     "ca1": 11,
     "ca2": 10,
     "exam": 48,
     "total": 69
    },
    {
     "subject": "Chemistry",
     "arabic": "الكيمياء",
     "ca1": 6,
     "ca2": 6,
     "exam": 30,
     "total": 42
    },
    {
     "subject": "Physics",
     "arabic": "الفيزياء",
     "ca1": 6,
     "ca2": 5,
     "exam": 27,
     "total": 38
    },
    {
     "subject": "Geography",
     "arabic": "الجغرافيا",
     "ca1": 12,
     "ca2": 11,
     "exam": 56,
     "total": 79
    },
    {
     "subject": "Civic Education",
     "arabic": "التربية المدنية",
     "ca1": 8,
     "ca2": 8,
     "exam": 40,
     "total": 56
    },
    {
     "subject": "Agriculture",
     "arabic": "العلوم الزراعية",
     "ca1": 10,
     "ca2": 9,
     "exam": 44,
     "total": 63
    },
    {
     "subject": "Computer Studies",
     "arabic": "علوم الحاسوب",
     "ca1": 14,
     "ca2": 13,
     "exam": 61,
     "total": 88
    },
    {
     "subject": "Marketing",
     "arabic": "التسويق",
     "ca1": 9,
     "ca2": 8,
     "exam": 42,
     "total": 59
    },
    {
     "subject": "Islamic Studies",
     "arabic": "الدراسات الإسلامية",
     "ca1": 7,
     "ca2": 7,
     "exam": 33,
     "total": 47
    },
    {
     "subject": "Arabic",
     "arabic": "اللغة العربية",
     "ca1": 8,
     "ca2": 7,
     "exam": 37,
     "total": 52
    },
    {
     "subject": "Al-Qur'an",
     "arabic": "القرآن الكريم",
     "ca1": 11,
     "ca2": 10,
     "exam": 49,
     "total": 70
    }
   ],
   "totalScore": 783,
   "average": 60.2,
   "term": "First Term",
   "session": "2025/2026",
   "termEnds": "2025-12-12",
   "nextTermBegins": "2026-01-12",
   "teacherComment": "Takes part in lessons. Regular revision will help build confidence.",
   "conduct": "Satisfactory",
   "uploadedBy": "Demo Staff",
   "uploadedAt": "2025-12-15T09:00:00.000Z",
   "examApproval": {
    "by": "Demo Exam Officer",
    "at": "2025-12-15T09:00:00.000Z"
   },
   "release": {
    "by": "Demo Administrator",
    "at": "2025-12-15T09:00:00.000Z"
   }
  },
  {
   "id": "demo-nursery",
   "admissionNo": "YARA/2025/003",
   "studentName": "Aisha Bello",
   "className": "Pre Nursery",
   "gender": "Female",
   "position": "Good",
   "classSize": 22,
   "nextTermFees": 6000,
   "subjects": [
    {
     "subject": "English",
     "arabic": "اللغة الإنجليزية",
     "ca1": 10,
     "ca2": 10,
     "exam": 48,
     "total": 68
    },
    {
     "subject": "Mathematics",
     "arabic": "الحساب",
     "ca1": 10,
     "ca2": 9,
     "exam": 45,
     "total": 64
    },
    {
     "subject": "Basic Science",
     "arabic": "العلوم الأساسية",
     "ca1": 10,
     "ca2": 9,
     "exam": 44,
     "total": 63
    },
    {
     "subject": "Handwriting",
     "arabic": "الكتابة",
     "ca1": 11,
     "ca2": 10,
     "exam": 49,
     "total": 70
    },
    {
     "subject": "Social Norms",
     "arabic": "العادات الاجتماعية",
     "ca1": 8,
     "ca2": 7,
     "exam": 36,
     "total": 51
    },
    {
     "subject": "Arabic",
     "arabic": "اللغة العربية",
     "ca1": 9,
     "ca2": 8,
     "exam": 42,
     "total": 59
    },
    {
     "subject": "Al-Qur'an",
     "arabic": "القرآن الكريم",
     "ca1": 8,
     "ca2": 8,
     "exam": 40,
     "total": 56
    },
    {
     "subject": "Azkar",
     "arabic": "الأذكار",
     "ca1": 12,
     "ca2": 11,
     "exam": 53,
     "total": 76
    },
    {
     "subject": "Huruf",
     "arabic": "الحروف",
     "ca1": 7,
     "ca2": 7,
     "exam": 35,
     "total": 49
    },
    {
     "subject": "Khattu",
     "arabic": "الخط",
     "ca1": 10,
     "ca2": 10,
     "exam": 47,
     "total": 67
    }
   ],
   "totalScore": 623,
   "average": 62.3,
   "term": "First Term",
   "session": "2025/2026",
   "termEnds": "2025-12-12",
   "nextTermBegins": "2026-01-12",
   "teacherComment": "Takes part in lessons. Regular revision will help build confidence.",
   "conduct": "Satisfactory",
   "uploadedBy": "Demo Staff",
   "uploadedAt": "2025-12-15T09:00:00.000Z",
   "examApproval": {
    "by": "Demo Exam Officer",
    "at": "2025-12-15T09:00:00.000Z"
   },
   "release": {
    "by": "Demo Administrator",
    "at": "2025-12-15T09:00:00.000Z"
   }
  }
 ],
 "schedule": [
  {
   "id": "demo-opening",
   "kind": "term",
   "title": "First term begins",
   "term": "First Term",
   "session": "2025/2026",
   "date": "2025-09-08",
   "endDate": "",
   "weekday": "",
   "start": "",
   "end": "",
   "location": "",
   "className": "",
   "teacherId": ""
  },
  {
   "id": "demo-lesson",
   "kind": "lesson",
   "title": "Mathematics lesson",
   "term": "First Term",
   "session": "2025/2026",
   "date": "",
   "endDate": "",
   "weekday": "Monday",
   "start": "09:00",
   "end": "09:40",
   "location": "Classroom 4",
   "className": "Primary 4",
   "teacherId": "s2"
  },
  {
   "id": "demo-ca",
   "kind": "ca",
   "title": "First Mathematics C.A.",
   "term": "First Term",
   "session": "2025/2026",
   "date": "2025-10-13",
   "endDate": "",
   "weekday": "",
   "start": "09:00",
   "end": "09:40",
   "location": "Classroom 4",
   "className": "Primary 4",
   "teacherId": ""
  },
  {
   "id": "demo-exam",
   "kind": "exam",
   "title": "First term Mathematics exam",
   "term": "First Term",
   "session": "2025/2026",
   "date": "2025-12-08",
   "endDate": "",
   "weekday": "",
   "start": "09:00",
   "end": "10:00",
   "location": "Classroom 4",
   "className": "Primary 4",
   "teacherId": ""
  }
 ],
 "enrollments": [
  {
   "id": "e1",
   "childName": "Hauwa Umar",
   "gender": "Female",
   "dob": "2019-04-12",
   "classApplying": "Primary 1",
   "parentName": "Mr. Umar Danladi",
   "phone": "08031234567",
   "email": "",
   "address": "Sabon Gari, Jalingo",
   "previousSchool": "Little Angels Nursery",
   "status": "Pending",
   "submittedAt": "2025-09-01T10:00:00.000Z",
   "reference": "YARA-APP-1001"
  },
  {
   "id": "e2",
   "childName": "Abdullahi Musa",
   "gender": "Male",
   "dob": "2013-08-20",
   "classApplying": "JSS 1",
   "parentName": "Alh. Musa Buba",
   "phone": "08052345678",
   "email": "",
   "address": "Mile Six, Jalingo",
   "previousSchool": "Al-Mubeen Primary",
   "status": "Approved",
   "submittedAt": "2025-08-28T12:00:00.000Z",
   "reference": "YARA-APP-1002"
  }
 ],
 "receipts": [],
 "signatures": {
  "principal": "",
  "examOfficer": ""
 },
 "settings": {
  "phone": "+234 803 426 4769",
  "email": "yerimaahmaduroyalacademy@gmail.com",
  "address": "Baba Ya'u, Jalingo, Taraba State, Nigeria",
  "hours": "Mon to Fri, 7:00 am to 4:00 pm",
  "motto": "Discipline and academic excellence."
 },
 "salaryVouchers": [
  {
   "id": "sal-demo-admin",
   "voucherNo": "SAL-2026-12-001",
   "staffId": "s1",
   "staffName": "Demo Administrator",
   "role": "admin",
   "month": 11,
   "year": 2026,
   "gross": 250000,
   "deduction": 10000,
   "net": 240000,
   "method": "Bank Transfer",
   "status": "Paid",
   "preparedBy": "Demo Finance Officer",
   "createdAt": "2026-12-15T09:00:00.000Z"
  },
  {
   "id": "sal-demo-teacher",
   "voucherNo": "SAL-2026-12-002",
   "staffId": "s2",
   "staffName": "Demo Teacher",
   "role": "teacher",
   "month": 11,
   "year": 2026,
   "gross": 150000,
   "deduction": 5000,
   "net": 145000,
   "method": "Bank Transfer",
   "status": "Paid",
   "preparedBy": "Demo Finance Officer",
   "createdAt": "2026-12-15T09:05:00.000Z"
  },
  {
   "id": "sal-demo-exam",
   "voucherNo": "SAL-2026-12-003",
   "staffId": "exam",
   "staffName": "Demo Exam Officer",
   "role": "exam-officer",
   "month": 11,
   "year": 2026,
   "gross": 180000,
   "deduction": 6000,
   "net": 174000,
   "method": "Bank Transfer",
   "status": "Paid",
   "preparedBy": "Demo Finance Officer",
   "createdAt": "2026-12-15T09:10:00.000Z"
  },
  {
   "id": "sal-demo-admissions",
   "voucherNo": "SAL-2026-12-004",
   "staffId": "admissions",
   "staffName": "Demo Admission Officer",
   "role": "admission-officer",
   "month": 11,
   "year": 2026,
   "gross": 180000,
   "deduction": 4000,
   "net": 176000,
   "method": "Bank Transfer",
   "status": "Paid",
   "preparedBy": "Demo Finance Officer",
   "createdAt": "2026-12-15T09:15:00.000Z"
  },
  {
   "id": "sal-demo-finance",
   "voucherNo": "SAL-2026-12-005",
   "staffId": "finance",
   "staffName": "Demo Finance Officer",
   "role": "finance-officer",
   "month": 11,
   "year": 2026,
   "gross": 180000,
   "deduction": 7000,
   "net": 173000,
   "method": "Bank Transfer",
   "status": "Paid",
   "preparedBy": "Demo Administrator",
   "createdAt": "2026-12-15T09:20:00.000Z"
  }
 ],
 "messages": [],
 "termDates": null,
 "attempts": []
};
