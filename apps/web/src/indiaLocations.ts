// Complete list of Indian States & Union Territories with state-wise districts.
// Active Twiggy Genie cities are always included cleanly.
export const INDIA_STATES_DISTRICTS: Record<string, string[]> = {
  'Andhra Pradesh': ['Anantapur', 'Chittoor', 'East Godavari', 'Guntur', 'Kadapa', 'Krishna', 'Kurnool', 'Nellore', 'Prakasam', 'Srikakulam', 'Visakhapatnam', 'Vizianagaram', 'West Godavari'],
  'Arunachal Pradesh': ['Changlang', 'East Siang', 'Itanagar', 'Lohit', 'Papum Pare', 'Tawang', 'West Kameng'],
  Assam: ['Barpeta', 'Cachar', 'Dibrugarh', 'Guwahati', 'Jorhat', 'Kamrup', 'Nagaon', 'Sivasagar', 'Sonitpur', 'Tinsukia'],
  Bihar: ['Araria', 'Begusarai', 'Bhagalpur', 'Bhojpur', 'Darbhanga', 'Gaya', 'Muzaffarpur', 'Nalanda', 'Patna', 'Purnia', 'Rohtas', 'Samastipur', 'Saran', 'Vaishali'],
  Chhattisgarh: ['Bastar', 'Bilaspur', 'Durg', 'Korba', 'Raigarh', 'Raipur', 'Rajnandgaon', 'Surguja'],
  Delhi: ['Central Delhi', 'Delhi', 'East Delhi', 'New Delhi', 'North Delhi', 'North West Delhi', 'South Delhi', 'South West Delhi', 'West Delhi'],
  Goa: ['North Goa', 'Panaji', 'Margao', 'South Goa'],
  Gujarat: ['Ahmedabad', 'Amreli', 'Anand', 'Bharuch', 'Bhavnagar', 'Gandhinagar', 'Jamnagar', 'Junagadh', 'Kutch', 'Mehsana', 'Navsari', 'Rajkot', 'Surat', 'Vadodara', 'Valsad'],
  Haryana: ['Ambala', 'Bhiwani', 'Faridabad', 'Gurugram', 'Hisar', 'Jhajjar', 'Karnal', 'Kurukshetra', 'Panipat', 'Rewari', 'Rohtak', 'Sirsa', 'Sonipat', 'Yamunanagar'],
  'Himachal Pradesh': ['Bilaspur', 'Chamba', 'Hamirpur', 'Kangra', 'Kullu', 'Mandi', 'Shimla', 'Sirmaur', 'Solan', 'Una'],
  Jharkhand: ['Bokaro', 'Deoghar', 'Dhanbad', 'East Singhbhum', 'Giridih', 'Hazaribagh', 'Jamshedpur', 'Palamu', 'Ranchi'],
  Karnataka: ['Ballari', 'Belagavi', 'Bengaluru', 'Bidar', 'Dakshina Kannada', 'Davanagere', 'Dharwad', 'Hassan', 'Kalaburagi', 'Mandya', 'Mysuru', 'Shivamogga', 'Tumakuru', 'Udupi'],
  Kerala: ['Alappuzha', 'Ernakulam', 'Idukki', 'Kannur', 'Kasaragod', 'Kochi', 'Kollam', 'Kottayam', 'Kozhikode', 'Malappuram', 'Palakkad', 'Pathanamthitta', 'Thiruvananthapuram', 'Thrissur', 'Wayanad'],
  'Madhya Pradesh': ['Bhopal', 'Chhindwara', 'Dewas', 'Gwalior', 'Indore', 'Jabalpur', 'Katni', 'Morena', 'Ratlam', 'Rewa', 'Sagar', 'Satna', 'Ujjain'],
  Maharashtra: ['Ahmednagar', 'Akola', 'Amravati', 'Aurangabad', 'Kolhapur', 'Mumbai', 'Nagpur', 'Nashik', 'Navi Mumbai', 'Pune', 'Satara', 'Solapur', 'Thane'],
  Manipur: ['Bishnupur', 'Churachandpur', 'Imphal East', 'Imphal West', 'Thoubal'],
  Meghalaya: ['East Khasi Hills', 'Jaintia Hills', 'Shillong', 'West Garo Hills'],
  Mizoram: ['Aizawl', 'Champhai', 'Kolasib', 'Lunglei'],
  Nagaland: ['Dimapur', 'Kohima', 'Mokokchung', 'Tuensang'],
  Odisha: ['Balasore', 'Bhubaneswar', 'Cuttack', 'Ganjam', 'Jharsuguda', 'Khordha', 'Mayurbhanj', 'Puri', 'Rourkela', 'Sambalpur'],
  Punjab: ['Amritsar', 'Bathinda', 'Ferozepur', 'Gurdaspur', 'Hoshiarpur', 'Jalandhar', 'Ludhiana', 'Mohali', 'Patiala', 'Sangrur'],
  Rajasthan: ['Ajmer', 'Alwar', 'Bhilwara', 'Bikaner', 'Jaipur', 'Jaisalmer', 'Jodhpur', 'Kota', 'Pali', 'Sikar', 'Udaipur'],
  Sikkim: ['East Sikkim', 'Gangtok', 'North Sikkim', 'South Sikkim', 'West Sikkim'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Erode', 'Kanchipuram', 'Kanyakumari', 'Madurai', 'Salem', 'Thanjavur', 'Tiruchirappalli', 'Tirunelveli', 'Vellore'],
  Telangana: ['Adilabad', 'Hyderabad', 'Karimnagar', 'Khammam', 'Mahbubnagar', 'Nalgonda', 'Nizamabad', 'Rangareddy', 'Warangal'],
  Tripura: ['Agartala', 'Dhalai', 'Gomati', 'West Tripura'],
  'Uttar Pradesh': [
    'Agra', 'Aligarh', 'Ambedkar Nagar', 'Amethi', 'Amroha', 'Auraiya', 'Ayodhya', 'Azamgarh',
    'Baghpat', 'Bahraich', 'Ballia', 'Balrampur', 'Banda', 'Barabanki', 'Bareilly', 'Basti',
    'Bhadohi', 'Bijnor', 'Budaun', 'Bulandshahr', 'Chandauli', 'Chitrakoot', 'Deoria', 'Etah',
    'Etawah', 'Farrukhabad', 'Fatehpur', 'Firozabad', 'Gautam Buddha Nagar', 'Ghaziabad',
    'Ghazipur', 'Gonda', 'Gorakhpur', 'Hamirpur', 'Hapur', 'Hardoi', 'Hathras', 'Jalaun',
    'Jaswantnagar', 'Jaunpur', 'Jhansi', 'Kannauj', 'Kanpur Dehat', 'Kanpur Nagar', 'Kasganj',
    'Kaushambi', 'Kushinagar', 'Lakhimpur Kheri', 'Lalitpur', 'Lucknow', 'Maharajganj',
    'Mahoba', 'Mainpuri', 'Mathura', 'Mau', 'Meerut', 'Mirzapur', 'Moradabad', 'Muzaffarnagar',
    'Noida', 'Pilibhit', 'Pratapgarh', 'Prayagraj', 'Raebareli', 'Rampur', 'Saharanpur', 'Sambhal',
    'Sant Kabir Nagar', 'Shahjahanpur', 'Shamli', 'Shravasti', 'Siddharthnagar', 'Sitapur',
    'Sonbhadra', 'Sultanpur', 'Unnao', 'Varanasi',
  ],
  Uttarakhand: ['Almora', 'Chamoli', 'Dehradun', 'Haridwar', 'Nainital', 'Pauri Garhwal', 'Rishikesh', 'Roorkee', 'Udham Singh Nagar'],
  'West Bengal': ['Asansol', 'Bankura', 'Bardhaman', 'Darjeeling', 'Durgapur', 'Hooghly', 'Howrah', 'Jalpaiguri', 'Kolkata', 'Malda', 'Murshidabad', 'Nadia', 'Siliguri'],
  'Andaman and Nicobar Islands': ['Nicobar', 'North and Middle Andaman', 'South Andaman'],
  Chandigarh: ['Chandigarh'],
  'Dadra and Nagar Haveli and Daman and Diu': ['Dadra and Nagar Haveli', 'Daman', 'Diu'],
  'Jammu and Kashmir': ['Anantnag', 'Baramulla', 'Jammu', 'Kathua', 'Pulwama', 'Srinagar', 'Udhampur'],
  Ladakh: ['Kargil', 'Leh'],
  Lakshadweep: ['Kavaratti'],
  Puducherry: ['Karaikal', 'Mahe', 'Puducherry', 'Yanam'],
};

export const ALL_STATE_NAMES = Object.keys(INDIA_STATES_DISTRICTS).sort();

const CITY_TO_STATE: Record<string, string> = {};
for (const [state, list] of Object.entries(INDIA_STATES_DISTRICTS)) {
  for (const district of list) {
    CITY_TO_STATE[district.toLowerCase()] = state;
  }
}

export function getStateForCity(city: string): string {
  return CITY_TO_STATE[city.trim().toLowerCase()] ?? 'Uttar Pradesh';
}
