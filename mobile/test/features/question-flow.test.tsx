import React from 'react';
import {fireEvent,render,screen,waitFor} from '@testing-library/react-native';
import RecordForm from '@/app/record-form';
import {medicalRecordsApi} from '@/features/doctor/medical-records-api';

jest.mock('expo-router',()=>({router:{replace:jest.fn()},useLocalSearchParams:()=>({id:'12'}),usePreventRemove:()=>jest.fn()}));
jest.mock('@/features/auth/use-authenticated-session',()=>{
  const session={token:'test'};
  return {useAuthenticatedSession:()=>session};
});
jest.mock('@/components/ui/app-icon',()=>({AppIcon:()=>null}));
jest.mock('@/hooks/use-centered-keyboard-scroll',()=>({useCenteredKeyboardScroll:()=>({scrollRef:{current:null}})}));
jest.mock('@/features/doctor/medical-records-api',()=>({medicalRecordsApi:{
  get:jest.fn().mockResolvedValue({template_id:1}),answers:jest.fn().mockResolvedValue([]),
  template:jest.fn().mockResolvedValue({sections:[{section_id:1,title:'Test',filled_by:'patient',questions:[
    {question_id:'a',question_text:'A',type_question:'radio',is_required:1,options:[{id:1,option_value:'yes',option_text:'Có'},{id:2,option_value:'no',option_text:'Không'}]},
    {question_id:'b',question_text:'B',type_question:'text',is_required:1,parent_question_id:'a',show_if_answer:'{"a":["yes"]}',options:[]},
    {question_id:'c',question_text:'C',type_question:'text',is_required:0,parent_question_id:'b',show_if_answer:'{"b":["test"]}',options:[]}
  ]}]}),saveAnswers:jest.fn().mockResolvedValue({count:1})
}}));
const press=async(label:string)=>fireEvent.press(screen.getByText(label));
test('review restores dependent drafts and sends only the visible answers',async()=>{
  await render(<RecordForm/>);
  await screen.findByText('Có');
  await press('Có');
  await press('Tiếp tục');
  await fireEvent.changeText(screen.getByLabelText('B'),'test');
  await press('Tiếp tục');
  await fireEvent.changeText(screen.getByLabelText('C'),'draft');
  await press('← Quay lại');
  await press('← Quay lại');
  await press('Không');
  expect(screen.getByText(/không còn áp dụng/)).toBeTruthy();
  await press('Có');
  await press('Tiếp tục');
  expect(screen.getByDisplayValue('test')).toBeTruthy();
  await press('Tiếp tục');
  expect(screen.getByDisplayValue('draft')).toBeTruthy();
  await press('Xác nhận');
  await fireEvent.press(screen.getByLabelText('Chỉnh sửa A'));
  await press('Không');
  await press('Xác nhận');
  expect(medicalRecordsApi.saveAnswers).not.toHaveBeenCalled();
  await press('Lưu và hoàn tất');
  await waitFor(()=>expect(medicalRecordsApi.saveAnswers).toHaveBeenCalledWith(expect.anything(),12,[{question_id:'a',question_option_id:2}]));
},20000);
