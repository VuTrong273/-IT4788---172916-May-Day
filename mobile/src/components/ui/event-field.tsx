import {useState} from 'react';
import {Modal,Pressable,ScrollView,Text,View,StyleSheet} from 'react-native';
import {localMinute} from '@/features/event-time';
import {DatePickerField} from '@/features/uas7/date-picker-field';
import {appColors as c} from '@/constants/app-theme';
import {AppIcon} from './app-icon';

export function EventField({value,onChange,label,optional,minimum}:{value:string;onChange:(value:string)=>void;label:string;optional?:boolean;minimum?:string|null}){
  const [hour,setHour]=useState<string|null>(null);
  const [open,setOpen]=useState(false);
  const now=localMinute();
  const start=minimum?localMinute(Date.parse(minimum)):'';
  const day=value.slice(0,10);
  const valid=(time:string)=>time<=now && time>=start;
  return <View style={{gap:8}}>
    <DatePickerField label={label} optional={optional} minimum={start.slice(0,10)} value={day} emptyLabel="Chưa ghi ngày" clearLabel="Không ghi ngày"
      onChange={date=>onChange(date?date+'T'+(value.slice(11)||now.slice(11)):'')}/>
    {!!day && <Pressable accessibilityRole="button" onPress={()=>{setHour(null);setOpen(true)}} style={s.control}>
      <AppIcon name="pending"/><Text style={s.text}>Giờ ghi nhận · {value.slice(11)}</Text>
    </Pressable>}
    <Modal visible={open} transparent onRequestClose={()=>setOpen(false)} animationType="fade">
      <View style={s.overlay}>
        <View style={s.panel}>
          <Text style={s.text}>{hour===null?'Chọn giờ':'Chọn phút · '+hour+':…'}</Text>
          <ScrollView contentContainerStyle={s.options}>
            {Array.from({length:hour===null?24:60},(_,i)=>{
              const part=String(i).padStart(2,'0');
              const stamp=day+'T'+(hour===null?part+':00':hour+':'+part);
              const enabled=hour===null?stamp<=now && stamp.slice(0,14)+'59'>=start:valid(stamp);
              return <Pressable key={part} disabled={!enabled} accessibilityRole="button" accessibilityState={{disabled:!enabled}} style={s.option}
                onPress={()=>{if(hour===null)setHour(part);else{onChange(stamp);setOpen(false)}}}>
                <Text style={[s.text,{color:enabled?c.primary:c.border}]}>{part}</Text>
              </Pressable>
            })}
          </ScrollView>
          <Pressable accessibilityRole="button" style={s.control} onPress={()=>hour!==null?setHour(null):setOpen(false)}><Text style={s.text}>{hour!==null?'Quay lại':'Hủy'}</Text></Pressable>
        </View>
      </View>
    </Modal>
  </View>
}
const s=StyleSheet.create({
  text:{color:c.ink,fontSize:16},control:{minHeight:48,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,borderWidth:1,borderColor:c.border,borderRadius:12},
  panel:{width:'100%',maxWidth:420,maxHeight:'75%',borderRadius:16,backgroundColor:c.surface,padding:16,gap:12},
  overlay:{flex:1,backgroundColor:'rgba(15,23,42,.35)',padding:16,alignItems:'center',justifyContent:'center'},
  options:{flexDirection:'row',flexWrap:'wrap',justifyContent:'center'},option:{minWidth:48,minHeight:48,justifyContent:'center',alignItems:'center'},
});
