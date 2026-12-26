# Case 1: Gayab Ghanti (Script Draft)

**Pack ID:** `gayab-ghanti-hi` (v1) · **Language:** `hi-IN` (Hinglish) · **Evaluator:** `STREET` · **TTS Model:** `bulbul:v4-flash`  
**Structured source:** [`gayab-ghanti.lines.json`](./gayab-ghanti.lines.json) (keep both files in sync; `tts.mjs` reads the JSON source).  
**Status:** Draft ready for Hindi-speaker review and Tara voice selection.

> **Premise:** The brass bell (*peetal ki ghanti*) outside the community hall has vanished. Everyone suspects a thief with a handcart (*thela*).  
> **Twist:** Nobody stole it. Ramu Kaka, the watchman, took it to a brass repair shop because it had been broken for months and everyone just walked past.  
> **Closing line:** *"Cheezein ek din mein nahi toot-ti. Hum dekhna band kar dete hain."*

## Characters (fictional)

| Character | Role |
| --- | --- |
| **Inspector Tara** | Dry, warm, curious neighbourhood detective. Never mocks the walker, area, or residents. |
| **Ramu Kaka** | Watchman at the community hall for twenty years; missing tonight. |
| **Raju bhaiya** | Evening scrap dealer who pushes a wooden *thela* past the hall. |
| **Bhatia ji** | Retired neighbour who disliked the cracked bell's sound during his evening rest. |

## Writing rules check

- Every spoken sentence is strictly under 15 words (max measured: **13 words** across all captions and TTS lines).
- Caption text uses everyday Roman Hinglish.
- TTS text uses Devanagari for Hindi words and Latin script for common English words, following Bulbul v4-flash code-mixed guidance.
- No violence, real people, real brands, or accusations against actual neighbours.
- Maximum single TTS request length: **437 characters** (limit: 2,500 characters).
- Total inventory: **70 lines** (7 narration/ending beats, 3 questions, 36 clue clips, 6 stop lines, 5 thinking fillers, 2 safety lines, 3 retry/tap-fallback lines, 4 tap confirmations, 1 end-early line, 3 demo-cut lines).

---

## Main walk beats (`B1`–`B7`, `Q1`–`Q3`)

### `B1` · 0:00 · `NARRATION` → `B2`
- **Sound cue:** Soft dusk ambience, two footsteps, distant scooter horn fading
- **Caption (Roman Hinglish):**  
  Namaste, assistant. Main Inspector Tara hoon. Aaj ki walk aam nahi hai. Community hall ke bahar ki peetal ki ghanti gayab ho gayi hai. Har roz subah wahi bajti thi. Aur aaj subah? Sirf khali hook. Log bol rahe hain chor le gaya. Mujhe shor par kam, aur saboot par zyada bharosa hai. Chalo, aaram se chalo. Aaj tumhare pair meri gadi hain. Aur tumhari aankhein mera chashma. Main sawaal poochungi, tum bas dekh kar bol dena. Traffic ka dhyaan rakhna. Ready? Chalo shuru karte hain.
- **TTS text (Bulbul v4-flash):**  
  नमस्ते, assistant. मैं Inspector तारा हूँ। आज की walk आम नहीं है। Community hall के बाहर की पीतल की घंटी गायब हो गई है। हर रोज़ सुबह वही बजती थी। और आज सुबह? सिर्फ़ खाली hook. लोग बोल रहे हैं चोर ले गया। मुझे शोर पर कम, और सबूत पर ज़्यादा भरोसा है। चलो, आराम से चलो। आज तुम्हारे पैर मेरी गाड़ी हैं। और तुम्हारी आँखें मेरा चश्मा। मैं सवाल पूछूँगी, तुम बस देख कर बोल देना। Traffic का ध्यान रखना। Ready? चलो शुरू करते हैं।

### `B2` · 1:00 · `NARRATION` → `Q1`
- **Sound cue:** Creak of an empty iron hook, light breeze through trees
- **Caption (Roman Hinglish):**  
  Lo, main gate ki tasveer suno. Wahi purana lohe ka hook, hawa mein hil raha hai. Ghanti bhaari thi. Ek akele haath se bhaagna mushkil hai. Isliye shak ek thele par ja raha hai. Is case mein teen naam hain. Pehle, Raju bhaiya. Woh shaam ko thela lekar yahin se guzarte hain. Doosre, Bhatia ji. Unhe ghanti ki awaaz se neend kharab lagti thi. Aur teesre, hamare watchman Ramu Kaka. Bees saal se gate par hain. Ajeeb baat yeh hai ki aaj unka stool bhi khali hai. Ek minute, aage ka rasta zara dekho.
- **TTS text (Bulbul v4-flash):**  
  लो, main gate की तस्वीर सुनो। वही पुराना लोहे का hook, हवा में हिल रहा है। घंटी भारी थी। एक अकेले हाथ से भागना मुश्किल है। इसलिए शक एक ठेले पर जा रहा है। इस case में तीन नाम हैं। पहले, राजू भैया। वो शाम को ठेला लेकर यहीं से गुज़रते हैं। दूसरे, भाटिया जी। उन्हें घंटी की आवाज़ से नींद खराब लगती थी। और तीसरे, हमारे watchman रामू काका। बीस साल से gate पर हैं। अजीब बात ये है कि आज उनका stool भी खाली है। एक minute, आगे का रास्ता ज़रा देखो।

### `Q1` · 2:00 · `QUESTION` → `B3` (after matching `q1_*` clue)
- **Sound cue:** Soft brass chime after the question ends
- **Caption:** Chor thela lekar bhaaga tha. Aage raasta kaisa hai?
- **TTS text:** चोर ठेला लेकर भागा था। आगे रास्ता कैसा है?

### `B3` · 2:45 · `NARRATION` → `Q2`
- **Sound cue:** Notebook page flip, soft wooden wheel creak in the distance
- **Caption (Roman Hinglish):**  
  Note kar liya. Yeh detail mujhe kaam ki lagi. Gate ke paas zameen par ek halki si lakeer hai. Jaise koi bhaari thela dheere dheere khicha gaya ho. Jaldbazi nahi thi. Balki dhyaan se le jaaya gaya tha. Maine Raju bhaiya ko phone lagaya. Woh apna thela check karwa chuke hain. Sirf akhbaar aur purane dibbe nikle. Unhone ek baat batayi. Kal shaam woh der tak chai pee rahe the. Tab hall ke gate par ek safed rumal latka tha. Woh toh sirf Ramu Kaka rakhte hain. Ek aur sawaal, dimaag khula rakho.
- **TTS text (Bulbul v4-flash):**  
  Note कर लिया। ये detail मुझे काम की लगी। Gate के पास ज़मीन पर एक हल्की सी लकीर है। जैसे कोई भारी ठेला धीरे धीरे खींचा गया हो। जल्दबाज़ी नहीं थी। बल्कि ध्यान से ले जाया गया था। मैंने राजू भैया को phone लगाया। वो अपना ठेला check करवा चुके हैं। सिर्फ़ अखबार और पुराने डिब्बे निकले। उन्होंने एक बात बताई। कल शाम वो देर तक चाय पी रहे थे। तब hall के gate पर एक सफ़ेद रूमाल लटका था। वो तो सिर्फ़ रामू काका रखते हैं। एक और सवाल, दिमाग खुला रखो।

### `Q2` · 4:15 · `QUESTION` → `B4` (after matching `q2_*` clue)
- **Sound cue:** Soft brass chime after the question ends
- **Caption:** Yahan kisi ne use dekha kyun nahi? Aas-paas roshni kaisi hai?
- **TTS text:** यहाँ किसी ने उसे देखा क्यों नहीं? आस-पास रोशनी कैसी है?

### `B4` · 5:00 · `NARRATION` → `Q3`
- **Sound cue:** Pen tapping a pocket diary, faint bicycle bell
- **Caption (Roman Hinglish):**  
  Samajh aa gaya. Andhere aur khamoshi mein aadmi kya nahi chhupa sakta. Ab Bhatia ji se baat hui. Woh thoda sharminda lage. Bole, haan maine shikayat ki thi. Par main ghanti kyun churaunga? Mujhe bas uski phati hui awaaz chubhti thi. Ek second. Phati hui awaaz? Ghanti ki aawaaz mein darar thi. Phir bhi roz subah log sunte rahe aur nikal gaye. Idhar Ramu Kaka ka kamra band hai. Unki torch gayab hai. Chaabi desk par padi hai. Aakhiri sawaal, ek baar phir gaur se dekho.
- **TTS text (Bulbul v4-flash):**  
  समझ आ गया। अंधेरे और खामोशी में आदमी क्या नहीं छुपा सकता। अब भाटिया जी से बात हुई। वो थोड़ा शर्मिंदा लगे। बोले, हाँ मैंने शिकायत की थी। पर मैं घंटी क्यों चुराऊँगा? मुझे बस उसकी फटी हुई आवाज़ चुभती थी। एक second. फटी हुई आवाज़? घंटी की आवाज़ में दरार थी। फिर भी रोज़ सुबह लोग सुनते रहे और निकल गए। इधर रामू काका का कमरा बंद है। उनकी torch गायब है। चाबी desk पर पड़ी है। आखिरी सवाल, एक बार फिर गौर से देखो।

### `Q3` · 6:30 · `QUESTION` → `B5` (after matching `q3_*` clue)
- **Sound cue:** Soft brass chime after the question ends
- **Caption:** Usne kuch phenka hoga. Aas-paas kya dikh raha hai?
- **TTS text:** उसने कुछ फेंका होगा। आस-पास क्या दिख रहा है?

### `B5` · 7:15 · `NARRATION` → `B6`
- **Sound cue:** Crisp paper unfolding, soft evening crickets
- **Caption (Roman Hinglish):**  
  Shaabash, assistant. Ab suno mujhe kya mila. Gate ke register ke neeche ek neeli parchi fasi thi. Parchi bheegi nahi thi, bas mod kar rakhi thi. Upar haath se likha tha: Purani Kasera Dukaan. Neeche ek date aur bees gram peetal ka hisaab. Aur saath mein ek chhota note. Ghanti ka kunda dheela hai. Budhwar shaam tak welding ho jayegi. Kisi chor ko receipt ki zaroorat nahi hoti. Receipt sirf wahi rakhta hai jise cheez wapas laani ho. Chal ab aakhiri mod ki taraf badho.
- **TTS text (Bulbul v4-flash):**  
  शाबाश, assistant. अब सुनो मुझे क्या मिला। Gate के register के नीचे एक नीली पर्ची फँसी थी। पर्ची भीगी नहीं थी, बस मोड़ कर रखी थी। ऊपर हाथ से लिखा था: पुरानी कसेरा दुकान। नीचे एक date और बीस ग्राम पीतल का हिसाब। और साथ में एक छोटा note. घंटी का कुंडा ढीला है। बुधवार शाम तक welding हो जाएगी। किसी चोर को receipt की ज़रूरत नहीं होती। Receipt सिर्फ़ वही रखता है जिसे चीज़ वापस लानी हो। चल अब आखिरी मोड़ की तरफ़ बढ़ो।

### `B6` · 8:15 · `NARRATION` → `B7`
- **Sound cue:** Warm single resonant brass bell chime fading gently
- **Caption (Roman Hinglish):**  
  Case solved. Kisi ne ghanti nahi churayi thi. Ramu Kaka khud use thele par rakh kar kasera dukaan le gaye. Kyun? Kyunki ghanti mahinon se tooti hui thi. Awaz phati thi, aur kunda kisi din gir sakta tha. Unhone teen baar logon ko bataya tha. Sab ne kaha, dekhenge. Par dekha kisi ne nahi. Sab aankh band kar lete hain. Phir koi chupchaap zimmedaari utha leta hai. Wahi ghanti ab chamak kar wapas aane wali hai. Mujhe lagta hai, yeh kahani sirf ghanti ki nahi thi.
- **TTS text (Bulbul v4-flash):**  
  Case solved. किसी ने घंटी नहीं चुराई थी। रामू काका खुद उसे ठेले पर रख कर कसेरा दुकान ले गए। क्यों? क्योंकि घंटी महीनों से टूटी हुई थी। आवाज़ फटी थी, और कुंडा किसी दिन गिर सकता था। उन्होंने तीन बार लोगों को बताया था। सब ने कहा, देखेंगे। पर देखा किसी ने नहीं। सब आँख बंद कर लेते हैं। फिर कोई चुपचाप ज़िम्मेदारी उठा लेता है। वही घंटी अब चमक कर वापस आने वाली है। मुझे लगता है, ये कहानी सिर्फ़ घंटी की नहीं थी।

### `B7` · 9:15 · `ENDING` → end
- **Sound cue:** Double soft brass bell, gentle dusk footsteps slowing to a halt
- **Caption (Roman Hinglish):**  
  Ruko aur suno. Cheezein ek din mein nahi toot-ti. Hum dekhna band kar dete hain. Aaj tumne sirf case nahi suljhaya. Jo tumne raaste mein dekha, woh ab ek report draft ban chuka hai. Bas ek baar check kar lena, aur sahi lage toh bhej dena. Isse kisi aur Ramu Kaka ko akele nahi bhaagna padega. Shukriya mere saath chalne ke liye, assistant. Agli walk par milenge. Suna hai park ki ghadi ulta chalne lagi hai. Taiyaar rehna.
- **TTS text (Bulbul v4-flash):**  
  रुको और सुनो। चीज़ें एक दिन में नहीं टूटतीं। हम देखना बंद कर देते हैं। आज तुमने सिर्फ़ case नहीं सुलझाया। जो तुमने रास्ते में देखा, वो अब एक report draft बन चुका है। बस एक बार check कर लेना, और सही लगे तो भेज देना। इससे किसी और रामू काका को अकेले नहीं भागना पड़ेगा। शुक्रिया मेरे साथ चलने के लिए, assistant. अगली walk पर मिलेंगे। सुना है park की घड़ी उल्टा चलने लगी है। तैयार रहना।

---

## Clue branches (36 distinct clips = 3 questions × 4 clue keys × 3 variants)

### `Q1` clues

| ID | Clue key | Caption | TTS text |
| --- | --- | --- | --- |
| `q1_pothole_1` | `POTHOLE` | Gadda! Thela yahin atka hoga. Pahiye ka nishaan dekho. Yeh case seedha nahi hai. | गड्ढा! ठेला यहीं अटका होगा। पहिये का निशान देखो। ये case सीधा नहीं है। |
| `q1_pothole_2` | `POTHOLE` | Tooti sadak aur bhaari thela. Mushkil jodi hai. Yahan rukna majboori thi, shauk nahi. | टूटी सड़क और भारी ठेला। मुश्किल जोड़ी है। यहाँ रुकना मजबूरी थी, शौक नहीं। |
| `q1_pothole_3` | `POTHOLE` | Ek aur gadda, bilkul mod par. Yahin kisi ka jhatka laga hoga. Note kar liya. | एक और गड्ढा, बिल्कुल मोड़ पर। यहीं किसी का झटका लगा होगा। Note कर लिया। |
| `q1_garbage_1` | `GARBAGE` | Kachre ke paas ruka tha. Saboot chhupane ki sabse aasaan jagah. Dimaag tez tha. | कचरे के पास रुका था। सबूत छुपाने की सबसे आसान जगह। दिमाग तेज़ था। |
| `q1_garbage_2` | `GARBAGE` | Ganda dher, aur raasta tang. Koi bhi yahan jaldi se mudta nahi. Achha clue mila. | गंदा ढेर, और रास्ता तंग। कोई भी यहाँ जल्दी से मुड़ता नहीं। अच्छा clue मिला। |
| `q1_garbage_3` | `GARBAGE` | Kachre ke kinare se thela ghuma hoga. Koi chhupi cheez giri bhi ho sakti hai. | कचरे के किनारे से ठेला घूमा होगा। कोई छुपी चीज़ गिरी भी हो सकती है। |
| `q1_streetlight_1` | `STREETLIGHT` | Light band. Isiliye kisi ne chehra nahi dekha. Andhera sabse bada bahana hai. | Light बंद। इसीलिए किसी ने चेहरा नहीं देखा। अंधेरा सबसे बड़ा बहाना है। |
| `q1_streetlight_2` | `STREETLIGHT` | Khamba chup hai, roshni gayab. Aage badhte waqt sambhal kar chalna, assistant. | खंभा चुप है, रोशनी गायब। आगे बढ़ते वक्त संभल कर चलना, assistant. |
| `q1_streetlight_3` | `STREETLIGHT` | Yahan shaam ko bhi raat lagti hai. Thele waale ne isi andhere ka fayda uthaya. | यहाँ शाम को भी रात लगती है। ठेले वाले ने इसी अंधेरे का फ़ायदा उठाया। |
| `q1_clear_1` | `CLEAR` | Raasta saaf hai. Matlab woh bina ruke nikal gaya. Kaam ki baat hai. | रास्ता साफ़ है। मतलब वो बिना रुके निकल गया। काम की बात है। |
| `q1_clear_2` | `CLEAR` | Yahan koi rukawat nahi dikhi. Chalo, achhi khabar hai. Aage dekh kar chalte hain. | यहाँ कोई रुकावट नहीं दिखी। चलो, अच्छी खबर है। आगे देख कर चलते हैं। |
| `q1_clear_3` | `CLEAR` | Saaf gali, bina rukaawat. Phir bhi nishaan chhodna aasaan nahi hota. Chalte raho. | साफ़ गली, बिना रुकावट। फिर भी निशान छोड़ना आसान नहीं होता। चलते रहो। |

### `Q2` clues

| ID | Clue key | Caption | TTS text |
| --- | --- | --- | --- |
| `q2_pothole_1` | `POTHOLE` | Gadda! Log apna kadam bachane mein lage the. Upar dekhna hi bhool gaye. | गड्ढा! लोग अपना कदम बचाने में लगे थे। ऊपर देखना ही भूल गए। |
| `q2_pothole_2` | `POTHOLE` | Saamne kharab sadak ho, toh sab neeche dekhte hain. Thela aaraam se nikal gaya. | सामने खराब सड़क हो, तो सब नीचे देखते हैं। ठेला आराम से निकल गया। |
| `q2_pothole_3` | `POTHOLE` | Yahan paon sambhaalna zaroori hai. Shayad isliye kisi ne ghanti le jaate nahi dekha. | यहाँ पाँव संभालना ज़रूरी है। शायद इसलिए किसी ने घंटी ले जाते नहीं देखा। |
| `q2_garbage_1` | `GARBAGE` | Kachre ke paas ruka tha. Wahan log naak dhak kar tez chalte hain. Kaun dekhega? | कचरे के पास रुका था। वहाँ लोग नाक ढक कर तेज़ चलते हैं। कौन देखेगा? |
| `q2_garbage_2` | `GARBAGE` | Gandagi ki wajah se yeh kona sunsaan lagta hai. Achhi chhupne ki jagah mili use. | गंदगी की वजह से ये कोना सुनसान लगता है। अच्छी छुपने की जगह मिली उसे। |
| `q2_garbage_3` | `GARBAGE` | Kachre ka dher dekh kar sab door se guzar jaate hain. Galti dekhne waalon ki nahi. | कचरे का ढेर देख कर सब दूर से गुज़र जाते हैं। गलती देखने वालों की नहीं। |
| `q2_streetlight_1` | `STREETLIGHT` | Light band. Isiliye kisi ne chehra nahi dekha. Gali mein sirf parchhaiyan thi. | Light बंद। इसीलिए किसी ने चेहरा नहीं देखा। गली में सिर्फ़ परछाइयाँ थीं। |
| `q2_streetlight_2` | `STREETLIGHT` | Batti bujhi hui hai. Shaam dhalte hi yeh hissa khamosh ho jaata hai. Note kar liya. | बत्ती बुझी हुई है। शाम ढलते ही ये हिस्सा खामोश हो जाता है। Note कर लिया। |
| `q2_streetlight_3` | `STREETLIGHT` | Ek tooti light poori gali ko bhula deti hai. Hum isi baat ka saboot dhoond rahe hain. | एक टूटी light पूरी गली को भुला देती है। हम इसी बात का सबूत ढूँढ रहे हैं। |
| `q2_clear_1` | `CLEAR` | Raasta saaf hai. Roshni bhi theek lag rahi hai. Phir kisi ne dekha kyun nahi? | रास्ता साफ़ है। रोशनी भी ठीक लग रही है। फिर किसी ने देखा क्यों नहीं? |
| `q2_clear_2` | `CLEAR` | Yahan sab dikh raha hai. Matlab woh log chhup nahi rahe the. Sochne wali baat hai. | यहाँ सब दिख रहा है। मतलब वो लोग छुप नहीं रहे थे। सोचने वाली बात है। |
| `q2_clear_3` | `CLEAR` | Ujaala bhi hai aur raasta khula. Shayad log samjhe woh koi normal kaam kar raha hai. | उजाला भी है और रास्ता खुला। शायद लोग समझे वो कोई normal काम कर रहा है। |

### `Q3` clues

| ID | Clue key | Caption | TTS text |
| --- | --- | --- | --- |
| `q3_pothole_1` | `POTHOLE` | Gadda! Thela yahin atka hoga. Pahiye ka nishaan dekho. Kuch haath se fisla zaroor hai. | गड्ढा! ठेला यहीं अटका होगा। पहिये का निशान देखो। कुछ हाथ से फिसला ज़रूर है। |
| `q3_pothole_2` | `POTHOLE` | Yeh gadda raaste ki asli kahani sunata hai. Maine file mein darj kar liya. | ये गड्ढा रास्ते की असली कहानी सुनाता है। मैंने file में दर्ज कर लिया। |
| `q3_pothole_3` | `POTHOLE` | Sadak ke is zakhm par sab chup hain. Aaj hum nahi. Ek report tayyar hai. | सड़क के इस ज़ख्म पर सब चुप हैं। आज हम नहीं। एक report तैयार है। |
| `q3_garbage_1` | `GARBAGE` | Kachre ke paas ruka tha. Saboot chhupane ki sabse aasaan jagah. Par humne dekh liya. | कचरे के पास रुका था। सबूत छुपाने की सबसे आसान जगह। पर हमने देख लिया। |
| `q3_garbage_2` | `GARBAGE` | Is dher mein koi parchi ya rassi giri ho sakti hai. Haath mat lagana, maine note kiya. | इस ढेर में कोई पर्ची या रस्सी गिरी हो सकती है। हाथ मत लगाना, मैंने note किया। |
| `q3_garbage_3` | `GARBAGE` | Aas-paas kachra bikhra hai. Safai bhi zaroori hai, aur sach bhi. Dono likh liya. | आस-पास कचरा बिखरा है। सफ़ाई भी ज़रूरी है, और सच भी। दोनों लिख लिया। |
| `q3_streetlight_1` | `STREETLIGHT` | Light band. Isiliye kisi ne chehra nahi dekha. Neeche kya gira, yeh bhi chhup gaya. | Light बंद। इसीलिए किसी ने चेहरा नहीं देखा। नीचे क्या गिरा, ये भी छुप गया। |
| `q3_streetlight_2` | `STREETLIGHT` | Andhere mein chhoti cheez kho jaati hai. Humne yeh khamba report mein jod diya. | अंधेरे में छोटी चीज़ खो जाती है। हमने ये खंभा report में जोड़ दिया। |
| `q3_streetlight_3` | `STREETLIGHT` | Phir wahi bujhi hui light. Achha kiya jo bata diya. Dhyaan se kadam rakho. | फिर वही बुझी हुई light. अच्छा किया जो बता दिया। ध्यान से कदम रखो। |
| `q3_clear_1` | `CLEAR` | Raasta saaf hai. Matlab woh bina ruke nikal gaya. Usne kuch phenka hi nahi. | रास्ता साफ़ है। मतलब वो बिना रुके निकल गया। उसने कुछ फेंका ही नहीं। |
| `q3_clear_2` | `CLEAR` | Kuch bikhra nahi mila. Yeh bhi ek clue hai. Chor aksar galti karta hai. | कुछ बिखरा नहीं मिला। ये भी एक clue है। चोर अक्सर गलती करता है। |
| `q3_clear_3` | `CLEAR` | Saaf jagah dekh kar mann halka hua. Lagta hai faisla gate ke paas hi chhupa hai. | साफ़ जगह देख कर मन हल्का हुआ। लगता है फ़ैसला gate के पास ही छुपा है। |

---

## Stop lines (`stop_1`–`stop_6`, "Ruk kyun gaye?")

Played once per stop after 6 seconds of stillness. Gentle, zero pressure to hurry.

| ID | Caption | TTS text |
| --- | --- | --- |
| `stop_1` | Ruk kyun gaye? Koi baat nahi, main yahin hoon. Traffic dekh lo. | रुक क्यों गए? कोई बात नहीं, मैं यहीं हूँ। Traffic देख लो। |
| `stop_2` | Chai ki dukaan dikh gayi kya? Koi jaldi nahi. Jab ready ho tab chalna. | चाय की दुकान दिख गई क्या? कोई जल्दी नहीं। जब ready हो तब चलना। |
| `stop_3` | Ek chhota break bhi banta hai. Ghanti bhaag kar kahin nahi jaa rahi. | एक छोटा break भी बनता है। घंटी भाग कर कहीं नहीं जा रही। |
| `stop_4` | Kadam tham gaye. Agar road cross kar rahe ho, toh pehle apna dhyaan rakho. | कदम थम गए। अगर road cross कर रहे हो, तो पहले अपना ध्यान रखना। |
| `stop_5` | Main pause par hoon. Saans lo, aas-paas dekho, phir aage badhenge. | मैं pause पर हूँ। साँस लो, आस-पास देखो, फिर आगे बढ़ेंगे। |
| `stop_6` | Detective ki diary band nahi hui. Jab mann kare tab pehla kadam rakhna. | Detective की diary बंद नहीं हुई। जब मन करे तब पहला कदम रखना। |

## Thinking fillers (`filler_1`–`filler_5`)

Played immediately when the walker finishes speaking, covering the server round-trip.

| ID | Caption | TTS text |
| --- | --- | --- |
| `filler_1` | Hmm, ruko, zara file mein dekhti hoon. | हम्म, रुको, ज़रा file में देखती हूँ। |
| `filler_2` | Achha? Ek second, likh lene do. | अच्छा? एक second, लिख लेने दो। |
| `filler_3` | Suna maine. Zara jod kar dekhti hoon. | सुना मैंने। ज़रा जोड़ कर देखती हूँ। |
| `filler_4` | Interesting. Ek pal rukna, assistant. | Interesting. एक पल रुकना, assistant. |
| `filler_5` | Theek hai, dimaag ki batti jala rahi hoon. | ठीक है, दिमाग की बत्ती जला रही हूँ। |

## Safety, retry, tap confirmations, and early end

| ID | Purpose | Caption | TTS text |
| --- | --- | --- | --- |
| `safety_1` | Pre-walk safety check | Traffic pehle, Tara baad mein. Ek earbud lagao ya awaaz kam rakho. Screen dekhte hue mat chalna. | Traffic पहले, तारा बाद में। एक earbud लगाओ या आवाज़ कम रखो। Screen देखते हुए मत चलना। |
| `safety_confirm` | After tapping ready | Bahut achha. Yeh app emergency ke liye nahi hai. Jaane pehchane raaste par chalna. Chalo shuru karein. | बहुत अच्छा। ये app emergency के लिए नहीं है। जाने पहचाने रास्ते पर चलना। चलो शुरू करें। |
| `retry_1` | 1st `UNCLEAR` retry | Shayad gaadi ki awaaz aa gayi. Ek baar aur bol do, main sun rahi hoon. | शायद गाड़ी की आवाज़ आ गई। एक बार और बोल दो, मैं सुन रही हूँ। |
| `retry_2` | Alternate retry | Theek se samajh nahi aaya. Chhote se bol do: gadda, kachra, light, ya saaf. | ठीक से समझ नहीं आया। छोटे से बोल दो: गड्ढा, कचरा, light, या साफ़। |
| `needs_tap_1` | Prompt for tap fallback | Koi baat nahi, awaaz se nahi toh ungli se sahi. Neeche se ek button chun lo. | कोई बात नहीं, आवाज़ से नहीं तो उंगली से सही। नीचे से एक button चुन लो। |
| `tap_pothole` | Tap confirmation | Gadda note kar liya. Ab aage dekhte hain. | गड्ढा note कर लिया। अब आगे देखते हैं। |
| `tap_garbage` | Tap confirmation | Kachra note kar liya. Ab aage dekhte hain. | कचरा note कर लिया। अब आगे देखते हैं। |
| `tap_streetlight` | Tap confirmation | Tooti light note kar li. Ab aage dekhte hain. | टूटी light note कर ली। अब आगे देखते हैं। |
| `tap_clear` | Tap confirmation | Raasta saaf hai. Note kar liya. | रास्ता साफ़ है। Note कर लिया। |
| `end_early` | Early stop (`STOP`) | Theek hai, aaj yahin rukte hain. Tumhara hisaab maine bacha kar rakh liya hai. Baad mein milte hain. | ठीक है, आज यहीं रुकते हैं। तुम्हारा हिसाब मैंने बचा कर रख लिया है। बाद में मिलते हैं। |

---

## 90-second desk-demo cut

One question, side-by-side transcript/clue/report result, no location or mic required. Demo reports are labelled and never appear on the real map.

**Primary fast sequence (97 words ≈ 45 s speech + answer/UI ≈ 70 s total):**  
`demo_intro` → `Q1` → `q1_<CLUE>_1` (reused) → `demo_reveal` → `demo_hook`

*(Alternative reusing `B1` instead of `demo_intro`: 162 words ≈ 72 s speech + answer/UI ≈ 88 s total.)*

| ID | Caption | TTS text |
| --- | --- | --- |
| `demo_intro` | Namaste, assistant. Main Inspector Tara hoon. Community hall ki peetal ki ghanti gayab hai. Chalo desk se hi suraag dekhte hain. | नमस्ते, assistant. मैं Inspector तारा हूँ। Community hall की पीतल की घंटी गायब है। चलो desk से ही सुराग देखते हैं। |
| *(reused)* `Q1` | Chor thela lekar bhaaga tha. Aage raasta kaisa hai? | चोर ठेला लेकर भागा था। आगे रास्ता कैसा है? |
| *(reused)* `q1_<CLUE>_1` | Matching first Q1 clue variant (`POTHOLE`, `GARBAGE`, `STREETLIGHT`, or `CLEAR`). | Same as Q1 clue table above. |
| `demo_reveal` | Asli twist suno. Kisi ne ghanti nahi churayi thi. Ramu Kaka use marammat ke liye le gaye. Kyunki woh mahinon se tooti thi. Cheezein ek din mein nahi toot-ti. Hum dekhna band kar dete hain. | असली twist सुनो। किसी ने घंटी नहीं चुराई थी। रामू काका उसे मरम्मत के लिए ले गए। क्योंकि वो महीनों से टूटी थी। चीज़ें एक दिन में नहीं टूटतीं। हम देखना बंद कर देते हैं। |
| `demo_hook` | Dekho, tumhari ek baat ne case bhi badla aur report bhi banayi. Poori walk phone par try karna. | देखो, तुम्हारी एक बात ने case भी बदला और report भी बनाई। पूरी walk phone पर try करना। |

---

## Hindi-speaker sign-off checklist (complete before marking F1 DONE)

- [ ] Tone sounds like Inspector Tara: dry, warm, curious, never mocking.
- [ ] Every Hindi/Hinglish word sounds natural when spoken aloud.
- [ ] Spelling consistency checked across captions (Roman Hinglish) and TTS text (Devanagari + English).
- [ ] All three `B1` voice samples heard and approved speaker ID recorded in [`../README.md`](../README.md).
- [ ] No real names, brands, violence, or accusations anywhere in the script.
