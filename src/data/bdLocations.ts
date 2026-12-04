export interface BdDivisionData {
  division: string;
  districts: Record<string, string[]>;
}

/**
 * Complete Bangladesh Administrative Directory:
 * All 8 Divisions, all 64 Districts, and key Upazilas / Thanas / Delivery Areas.
 */
export const BD_LOCATIONS: BdDivisionData[] = [
  {
    division: 'Dhaka',
    districts: {
      Dhaka: [
        'Jatrabari',
        'Dhanmondi',
        'Gulshan',
        'Banani',
        'Uttara',
        'Mirpur',
        'Mohammadpur',
        'Motijheel',
        'Wari',
        'Badda',
        'Bashundhara R/A',
        'Khilgaon',
        'Demra',
        'Keraniganj',
        'Savar',
        'Dohar',
        'Nawabganj',
      ],
      Gazipur: ['Gazipur Sadar', 'Tongi', 'Kaliakair', 'Kaliganj', 'Kapasia', 'Sreepur'],
      Narayanganj: ['Narayanganj Sadar', 'Siddhirganj', 'Fatullah', 'Bandar', 'Rupganj', 'Sonargaon', 'Araihazar'],
      Tangail: ['Tangail Sadar', 'Mirzapur', 'Kalihati', 'Madhupur', 'Sakhipur', 'Basail', 'Ghatail'],
      Manikganj: ['Manikganj Sadar', 'Singair', 'Saturia', 'Shivalaya', 'Ghior', 'Harirampur'],
      Munshiganj: ['Munshiganj Sadar', 'Sreenagar', 'Sirajdikhan', 'Lohajang', 'Tongibari', 'Gazaria'],
      Narsingdi: ['Narsingdi Sadar', 'Palash', 'Shibpur', 'Belabo', 'Monohardi', 'Raipura'],
      Faridpur: ['Faridpur Sadar', 'Bhanga', 'Boalmari', 'Alfadanga', 'Madhukhali', 'Nagarkanda'],
      Gopalganj: ['Gopalganj Sadar', 'Kashiani', 'Kotalipara', 'Muksudpur', 'Tungipara'],
      Madaripur: ['Madaripur Sadar', 'Kalkini', 'Rajoir', 'Shibchar'],
      Rajbari: ['Rajbari Sadar', 'Goalanda', 'Pangsha', 'Baliakandi', 'Kalukhali'],
      Shariatpur: ['Shariatpur Sadar', 'Naria', 'Zanjira', 'Bhedarganj', 'Damudya', 'Gosairhat'],
      Kishoreganj: ['Kishoreganj Sadar', 'Bhairab', 'Bajitpur', 'Katiadi', 'Pakundia', 'Karimganj'],
    },
  },
  {
    division: 'Chattogram',
    districts: {
      Chattogram: ['Agrabad', 'Nasirabad', 'Panchlaish', 'Halishahar', 'Kotwali', 'Patenga', 'Hathazari', 'Sitakunda', 'Patiya', 'Raozan'],
      'Cox\'s Bazar': ['Cox\'s Bazar Sadar', 'Chakaria', 'Teknaf', 'Ukhia', 'Ramu', 'Maheshkhali'],
      Cumilla: ['Cumilla Sadar', 'Laksam', 'Daudkandi', 'Chandina', 'Debidwar', 'Muradnagar', 'Chauddagram'],
      Brahmanbaria: ['Brahmanbaria Sadar', 'Ashuganj', 'Kasba', 'Nabinagar', 'Sarail', 'Bancharampur'],
      Chandpur: ['Chandpur Sadar', 'Hajiganj', 'Matlab North', 'Matlab South', 'Shahrasti', 'Faridganj'],
      Feni: ['Feni Sadar', 'Chhagalnaiya', 'Daganbhuiyan', 'Parshuram', 'Sonagazi', 'Fulgazi'],
      Noakhali: ['Noakhali Sadar', 'Begumganj', 'Chatkhil', 'Companiganj', 'Senbagh', 'Hatiya'],
      Lakshmipur: ['Lakshmipur Sadar', 'Raipur', 'Ramganj', 'Ramgati', 'Kamalnagar'],
      Rangamati: ['Rangamati Sadar', 'Kaptai', 'Baghaichhari', 'Barkal', 'Langadu'],
      Bandarban: ['Bandarban Sadar', 'Lama', 'Thanchi', 'Ruma', 'Alikadam', 'Naikhongchhari'],
      Khagrachhari: ['Khagrachhari Sadar', 'Dighinala', 'Matiranga', 'Panchhari', 'Ramgarh'],
    },
  },
  {
    division: 'Rajshahi',
    districts: {
      Rajshahi: ['Boalia', 'Motihar', 'Rajpara', 'Shah Makhdum', 'Paba', 'Puthia', 'Bagha', 'Godagari'],
      Bogura: ['Bogura Sadar', 'Sherpur', 'Shibganj', 'Gabtali', 'Dhunat', 'Sariakandi', 'Sonatala'],
      Pabna: ['Pabna Sadar', 'Ishwardi', 'Bera', 'Santhia', 'Sujanagar', 'Chatmohar'],
      Sirajganj: ['Sirajganj Sadar', 'Shahjadpur', 'Ullapara', 'Kazipur', 'Belkuchi', 'Raiganj'],
      Natore: ['Natore Sadar', 'Baraigram', 'Singra', 'Gurudaspur', 'Lalpur', 'Bagatipara'],
      Naogaon: ['Naogaon Sadar', 'Atrai', 'Badalgachhi', 'Manda', 'Mohadevpur', 'Patnitala'],
      Joypurhat: ['Joypurhat Sadar', 'Akkelpur', 'Kalai', 'Khetlal', 'Panchbibi'],
      Chapainawabganj: ['Chapainawabganj Sadar', 'Shibganj', 'Gomastapur', 'Nachole', 'Bholahat'],
    },
  },
  {
    division: 'Khulna',
    districts: {
      Khulna: ['Khulna Sadar', 'Sonadanga', 'Khalishpur', 'Daulatpur', 'Dumuria', 'Batiaghata', 'Paikgachha'],
      Jashore: ['Jashore Sadar', 'Abhaynagar', 'Bagherpara', 'Chaugachha', 'Jhikargachha', 'Keshabpur', 'Sharsha'],
      Satkhira: ['Satkhira Sadar', 'Assasuni', 'Debhata', 'Kalaroa', 'Kaliganj', 'Shyamnagar', 'Tala'],
      Bagerhat: ['Bagerhat Sadar', 'Mongla', 'Morrelganj', 'Fakirhat', 'Rampal', 'Chitalmari'],
      Kushtia: ['Kushtia Sadar', 'Bheramara', 'Daulatpur', 'Khoksa', 'Kumarkhali', 'Mirpur'],
      Jhenaidah: ['Jhenaidah Sadar', 'Harinakunda', 'Kaliganj', 'Kotchandpur', 'Maheshpur', 'Shailkupa'],
      Chuadanga: ['Chuadanga Sadar', 'Alamdanga', 'Damurhuda', 'Jibannagar'],
      Magura: ['Magura Sadar', 'Mohammadpur', 'Shalikha', 'Sreepur'],
      Meherpur: ['Meherpur Sadar', 'Gangni', 'Mujibnagar'],
      Narail: ['Narail Sadar', 'Kalia', 'Lohagara'],
    },
  },
  {
    division: 'Sylhet',
    districts: {
      Sylhet: ['Sylhet Sadar', 'Zindabazar', 'Amberkhana', 'South Surma', 'Beanibazar', 'Golapganj', 'Bishwanath', 'Jaintiapur'],
      Moulvibazar: ['Moulvibazar Sadar', 'Sreemangal', 'Kamalganj', 'Kulaura', 'Barlekha', 'Rajnagar'],
      Habiganj: ['Habiganj Sadar', 'Bahubal', 'Chunarughat', 'Madhabpur', 'Nabiganj', 'Shaistaganj'],
      Sunamganj: ['Sunamganj Sadar', 'Chhatak', 'Derai', 'Jagannathpur', 'Tahirpur', 'Bishwamvarpur'],
    },
  },
  {
    division: 'Barishal',
    districts: {
      Barishal: ['Barishal Sadar', 'Bakerganj', 'Babuganj', 'Banaripara', 'Gaurnadi', 'Mehendiganj', 'Wazirpur'],
      Bhola: ['Bhola Sadar', 'Borhanuddin', 'Char Fasson', 'Daulatkhan', 'Lalmohan', 'Tazumuddin'],
      Patuakhali: ['Patuakhali Sadar', 'Bauphal', 'Dashmina', 'Galachipa', 'Kalapara', 'Mirzaganj'],
      Pirojpur: ['Pirojpur Sadar', 'Bhandaria', 'Kawkhali', 'Mathbaria', 'Nazirpur', 'Nesarabad'],
      Jhalokati: ['Jhalokati Sadar', 'Kathalia', 'Nalchity', 'Rajapur'],
      Barguna: ['Barguna Sadar', 'Amtali', 'Bamna', 'Betagi', 'Patharghata', 'Taltali'],
    },
  },
  {
    division: 'Rangpur',
    districts: {
      Rangpur: ['Rangpur Sadar', 'Badarganj', 'Gangachhara', 'Kaunia', 'Mithapukur', 'Pirgachha', 'Pirganj'],
      Dinajpur: ['Dinajpur Sadar', 'Birampur', 'Birganj', 'Chirirbandar', 'Fulbari', 'Parbatipur', 'Setabganj'],
      Kurigram: ['Kurigram Sadar', 'Bhurungamari', 'Chilmari', 'Nageshwari', 'Rajarhat', 'Ulipur'],
      Gaibandha: ['Gaibandha Sadar', 'Gobindaganj', 'Palashbari', 'Sadullapur', 'Sundarganj', 'Sughatta'],
      Nilphamari: ['Nilphamari Sadar', 'Saidpur', 'Dimla', 'Domar', 'Jaldhaka', 'Kishoreganj'],
      Lalmonirhat: ['Lalmonirhat Sadar', 'Aditmari', 'Hatibandha', 'Kaliganj', 'Patgram'],
      Thakurgaon: ['Thakurgaon Sadar', 'Baliadangi', 'Haripur', 'Pirganj', 'Ranisankail'],
      Panchagarh: ['Panchagarh Sadar', 'Atwari', 'Boda', 'Debiganj', 'Tetulia'],
    },
  },
  {
    division: 'Mymensingh',
    districts: {
      Mymensingh: ['Mymensingh Sadar', 'Bhaluka', 'Gafargaon', 'Gauripur', 'Ishwarganj', 'Muktagachha', 'Trishal'],
      Jamalpur: ['Jamalpur Sadar', 'Baksiganj', 'Dewanganj', 'Islampur', 'Madarganj', 'Melandaha', 'Sarishabari'],
      Netrokona: ['Netrokona Sadar', 'Atpara', 'Barhatta', 'Durgapur', 'Kendua', 'Madan', 'Mohanganj'],
      Sherpur: ['Sherpur Sadar', 'Jhenaigati', 'Nakla', 'Nalitabari', 'Sreebardi'],
    },
  },
];

export function getDistrictsForDivision(divisionName: string): string[] {
  const found = BD_LOCATIONS.find((d) => d.division === divisionName);
  return found ? Object.keys(found.districts) : [];
}

export function getUpazilasForDistrict(divisionName: string, districtName: string): string[] {
  const found = BD_LOCATIONS.find((d) => d.division === divisionName);
  return found?.districts[districtName] ?? [];
}
