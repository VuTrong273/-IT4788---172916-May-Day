import { Injectable } from '@nestjs/common';
import { fail, success } from '../common/database.service.js';
import { object } from '../common/validation.js';
import { RED_FLAG_CONTENT, type RedFlagCode } from './red-flag.content.js';

const KNOWN_CODES = new Set<string>(
  RED_FLAG_CONTENT.questions.map((question) => question.code),
);

// Không đọc/ghi database: chỉ trả nội dung và tính kết quả từ câu trả lời.
@Injectable()
export class RedFlagService {
  config() {
    return success(RED_FLAG_CONTENT);
  }

  evaluate(body: unknown) {
    const input = object(body);
    if (input.answers === undefined)
      fail('2001', 'Missing required parameter');
    if (!Array.isArray(input.answers)) fail('2002', 'Expected an array');
    if (input.answers.length > KNOWN_CODES.size)
      fail('2003', 'Invalid array length');

    const matched = new Set<RedFlagCode>();
    for (const code of input.answers) {
      if (typeof code !== 'string') fail('2002', 'Expected a string');
      if (!KNOWN_CODES.has(code)) fail('2003', 'Unknown red flag code');
      matched.add(code as RedFlagCode);
    }

    const isRedFlag = matched.size > 0;
    return success({
      result: isRedFlag ? 'red_flag' : 'clear',
      matched: [...matched],
      next_step: isRedFlag ? 'emergency' : 'signup',
      emergency_number: RED_FLAG_CONTENT.emergency_number,
      version: RED_FLAG_CONTENT.version,
    });
  }
}
